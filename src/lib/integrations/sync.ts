import { prisma } from "@/lib/prisma";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import { isGoogleConfigured } from "@/lib/integrations/config";
import {
  refreshAccessToken,
  fetchGscTotals,
  fetchGa4OrganicTotals,
  type GscTotals,
  type Ga4Totals,
} from "@/lib/integrations/google";
import type { Integration, IntegrationProvider } from "@prisma/client";

export interface MappedMetric { metricKey: string; value: number }

// ─── Pure mappers (unit-testable without any network) ───

/** Map Search Console totals to portal metric snapshots. CTR is converted from fraction → percent. */
export function mapGscTotals(t: GscTotals): MappedMetric[] {
  return [
    { metricKey: "organic_clicks", value: Math.round(t.clicks) },
    { metricKey: "search_impressions", value: Math.round(t.impressions) },
    { metricKey: "ctr", value: Number((t.ctr * 100).toFixed(2)) },
    { metricKey: "avg_position", value: Number(t.position.toFixed(1)) },
  ];
}

/** Map GA4 organic totals to portal metric snapshots. */
export function mapGa4Totals(t: Ga4Totals): MappedMetric[] {
  return [
    { metricKey: "organic_users", value: Math.round(t.activeUsers) },
    { metricKey: "organic_sessions", value: Math.round(t.sessions) },
  ];
}

const sourceFor: Record<string, "GOOGLE_SEARCH_CONSOLE" | "GA4"> = {
  GOOGLE_SEARCH_CONSOLE: "GOOGLE_SEARCH_CONSOLE",
  GA4: "GA4",
};

/** Return a valid access token, refreshing (and persisting) it if it has expired. */
async function getValidAccessToken(integrationId: string): Promise<string> {
  const account = await prisma.integrationAccount.findUnique({ where: { integrationId } });
  if (!account?.accessToken) throw new Error("Not connected — no stored token.");

  const accessToken = decryptSecret(account.accessToken);
  const refreshToken = decryptSecret(account.refreshToken);
  const notExpired = account.expiresAt && account.expiresAt.getTime() > Date.now() + 60_000;
  if (accessToken && notExpired) return accessToken;

  if (!refreshToken) {
    if (accessToken) return accessToken; // best effort; may 401 and surface as a sync error
    throw new Error("Access token expired and no refresh token available — reconnect required.");
  }
  const refreshed = await refreshAccessToken(refreshToken);
  await prisma.integrationAccount.update({
    where: { integrationId },
    data: { accessToken: encryptSecret(refreshed.accessToken), expiresAt: refreshed.expiresAt },
  });
  return refreshed.accessToken;
}

async function writeSnapshots(clientId: string, provider: IntegrationProvider, metrics: MappedMetric[], start: Date, end: Date) {
  const source = sourceFor[provider];
  for (const m of metrics) {
    await prisma.metricSnapshot.deleteMany({ where: { clientId, metricKey: m.metricKey, periodStart: start, periodEnd: end } });
    await prisma.metricSnapshot.create({
      data: { clientId, metricKey: m.metricKey, value: m.value, periodStart: start, periodEnd: end, source, isAvailable: true },
    });
  }
}

export interface SyncResult { ok: boolean; message: string; written: number }

/**
 * Run a sync for one integration over a period. Records a SyncJob, calls the official API,
 * maps the results, writes MetricSnapshots, and updates integration status/lastSyncedAt/lastError.
 */
export async function runSync(integration: Integration, periodStart: Date, periodEnd: Date): Promise<SyncResult> {
  if (!isGoogleConfigured()) {
    return { ok: false, message: "Google OAuth is not configured on the server.", written: 0 };
  }
  if (integration.status !== "CONNECTED") return { ok: false, message: "Integration is not connected.", written: 0 };
  if (!integration.propertyId) return { ok: false, message: "Select a property before syncing.", written: 0 };

  const job = await prisma.syncJob.create({
    data: { integrationId: integration.id, status: "running", startedAt: new Date() },
  });

  const start = periodStart.toISOString().slice(0, 10);
  const end = periodEnd.toISOString().slice(0, 10);

  try {
    const accessToken = await getValidAccessToken(integration.id);
    let metrics: MappedMetric[] = [];

    if (integration.provider === "GOOGLE_SEARCH_CONSOLE") {
      const totals = await fetchGscTotals(accessToken, integration.propertyId, start, end);
      if (!totals) throw new Error("No Search Console data for the selected period.");
      metrics = mapGscTotals(totals);
    } else if (integration.provider === "GA4") {
      const totals = await fetchGa4OrganicTotals(accessToken, integration.propertyId, start, end);
      metrics = mapGa4Totals(totals);
    } else {
      throw new Error(`Automatic sync is not available for ${integration.provider}.`);
    }

    await writeSnapshots(integration.clientId, integration.provider, metrics, periodStart, periodEnd);
    await prisma.syncJob.update({ where: { id: job.id }, data: { status: "success", finishedAt: new Date(), message: `Wrote ${metrics.length} metrics` } });
    await prisma.integration.update({ where: { id: integration.id }, data: { status: "CONNECTED", lastSyncedAt: new Date(), lastError: null } });
    return { ok: true, message: `Synced ${metrics.length} metrics for ${start}–${end}.`, written: metrics.length };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown sync error";
    await prisma.syncJob.update({ where: { id: job.id }, data: { status: "error", finishedAt: new Date(), message } });
    await prisma.integration.update({ where: { id: integration.id }, data: { status: "ERROR", lastError: message } });
    return { ok: false, message, written: 0 };
  }
}
