import { googleClientId, googleClientSecret, googleRedirectUri, PROVIDER_SCOPES } from "@/lib/integrations/config";
import type { IntegrationProvider } from "@prisma/client";

const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";

export interface GoogleTokens {
  accessToken: string;
  refreshToken?: string;
  scope?: string;
  expiresAt: Date;
}

/** Build the Google consent URL for a provider. Offline access + consent prompt yields a refresh token. */
export function buildAuthUrl(provider: IntegrationProvider, state: string): string {
  const scope = PROVIDER_SCOPES[provider];
  if (!scope) throw new Error(`No OAuth scope configured for ${provider}`);
  const params = new URLSearchParams({
    client_id: googleClientId(),
    redirect_uri: googleRedirectUri(),
    response_type: "code",
    access_type: "offline",
    include_granted_scopes: "true",
    prompt: "consent",
    scope,
    state,
  });
  return `${AUTH_ENDPOINT}?${params.toString()}`;
}

export async function exchangeCodeForTokens(code: string): Promise<GoogleTokens> {
  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: googleClientId(),
      client_secret: googleClientSecret(),
      redirect_uri: googleRedirectUri(),
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw new Error(`Token exchange failed: ${res.status} ${await res.text()}`);
  const json = await res.json();
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    scope: json.scope,
    expiresAt: new Date(Date.now() + (json.expires_in ?? 3600) * 1000),
  };
}

export async function refreshAccessToken(refreshToken: string): Promise<GoogleTokens> {
  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: googleClientId(),
      client_secret: googleClientSecret(),
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) throw new Error(`Token refresh failed: ${res.status} ${await res.text()}`);
  const json = await res.json();
  return {
    accessToken: json.access_token,
    refreshToken, // Google does not resend the refresh token on refresh
    scope: json.scope,
    expiresAt: new Date(Date.now() + (json.expires_in ?? 3600) * 1000),
  };
}

async function authedJson<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`Google API ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

// ─── Search Console (official API) ───
export interface GscSite { siteUrl: string; permissionLevel: string }

export async function listGscSites(accessToken: string): Promise<GscSite[]> {
  const json = await authedJson<{ siteEntry?: GscSite[] }>(
    "https://searchconsole.googleapis.com/webmasters/v3/sites",
    accessToken,
  );
  return json.siteEntry ?? [];
}

export interface GscTotals { clicks: number; impressions: number; ctr: number; position: number }

export async function fetchGscTotals(accessToken: string, siteUrl: string, startDate: string, endDate: string): Promise<GscTotals | null> {
  const json = await authedJson<{ rows?: { clicks: number; impressions: number; ctr: number; position: number }[] }>(
    `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
    accessToken,
    { method: "POST", body: JSON.stringify({ startDate, endDate, dimensions: [] }) },
  );
  const row = json.rows?.[0];
  if (!row) return null;
  return { clicks: row.clicks, impressions: row.impressions, ctr: row.ctr, position: row.position };
}

// ─── GA4 Data API (official) ───
export interface Ga4Property { property: string; displayName: string }

export async function listGa4Properties(accessToken: string): Promise<Ga4Property[]> {
  const json = await authedJson<{ accountSummaries?: { propertySummaries?: { property: string; displayName: string }[] }[] }>(
    "https://analyticsadmin.googleapis.com/v1beta/accountSummaries",
    accessToken,
  );
  return (json.accountSummaries ?? []).flatMap((a) => a.propertySummaries ?? []);
}

export interface Ga4Totals { activeUsers: number; sessions: number }

export async function fetchGa4OrganicTotals(accessToken: string, propertyId: string, startDate: string, endDate: string): Promise<Ga4Totals> {
  const id = propertyId.replace(/^properties\//, "");
  const json = await authedJson<{ rows?: { metricValues: { value: string }[] }[] }>(
    `https://analyticsdata.googleapis.com/v1beta/properties/${id}:runReport`,
    accessToken,
    {
      method: "POST",
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        metrics: [{ name: "activeUsers" }, { name: "sessions" }],
        dimensionFilter: {
          filter: { fieldName: "sessionDefaultChannelGroup", stringFilter: { value: "Organic Search" } },
        },
      }),
    },
  );
  const row = json.rows?.[0];
  return { activeUsers: Number(row?.metricValues?.[0]?.value ?? 0), sessions: Number(row?.metricValues?.[1]?.value ?? 0) };
}
