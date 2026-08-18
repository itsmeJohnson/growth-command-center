import type { IntegrationProvider } from "@prisma/client";

// Google OAuth is configured via environment variables only — secrets never reach the browser (spec §34).
export function googleClientId() {
  return process.env.GOOGLE_CLIENT_ID ?? "";
}
export function googleClientSecret() {
  return process.env.GOOGLE_CLIENT_SECRET ?? "";
}
export function googleRedirectUri() {
  const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  return process.env.GOOGLE_OAUTH_REDIRECT ?? `${base}/api/integrations/google/callback`;
}

/** Whether real Google OAuth credentials are configured. When false, the UI shows "Not configured". */
export function isGoogleConfigured(): boolean {
  return Boolean(googleClientId() && googleClientSecret());
}

// OAuth scopes per provider (read-only, official APIs — spec §21/§22).
export const PROVIDER_SCOPES: Partial<Record<IntegrationProvider, string>> = {
  GOOGLE_SEARCH_CONSOLE: "https://www.googleapis.com/auth/webmasters.readonly",
  GA4: "https://www.googleapis.com/auth/analytics.readonly",
  GOOGLE_BUSINESS_PROFILE: "https://www.googleapis.com/auth/business.manage",
};

export const GOOGLE_PROVIDERS: IntegrationProvider[] = ["GOOGLE_SEARCH_CONSOLE", "GA4", "GOOGLE_BUSINESS_PROFILE"];

export const PROVIDER_LABEL: Record<string, string> = {
  GOOGLE_SEARCH_CONSOLE: "Google Search Console",
  GA4: "Google Analytics 4",
  GOOGLE_BUSINESS_PROFILE: "Google Business Profile",
  AHREFS: "Ahrefs",
  SEMRUSH: "Semrush",
  DATAFORSEO: "DataForSEO",
  SERPAPI: "SerpApi",
  MANUAL_CSV: "Manual / CSV",
};
