"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can } from "@/lib/rbac";
import { decryptSecret } from "@/lib/crypto";
import { runSync } from "@/lib/integrations/sync";
import { listGscSites, listGa4Properties } from "@/lib/integrations/google";
import type { IntegrationProvider } from "@prisma/client";

export type IntegrationState = { error?: string; ok?: boolean; message?: string };

async function guard(clientId: string) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." as const };
  if (!Can.editClientConfig(access.user.role)) return { error: "You do not have permission to manage integrations." as const };
  return { access };
}

export async function disconnectIntegrationAction(clientId: string, provider: IntegrationProvider): Promise<IntegrationState> {
  const g = await guard(clientId);
  if ("error" in g) return { error: g.error };

  const integration = await prisma.integration.findUnique({ where: { clientId_provider: { clientId, provider } } });
  if (integration) {
    await prisma.integrationAccount.deleteMany({ where: { integrationId: integration.id } });
    await prisma.integration.update({ where: { id: integration.id }, data: { status: "NOT_CONNECTED", propertyId: null, lastError: null, lastSyncedAt: null } });
  }
  await logActivity({ organizationId: g.access.user.organizationId, userId: g.access.user.id, clientId, action: "integration.disconnect", meta: { provider } });
  revalidatePath(`/c/${clientId}/settings`);
  return { ok: true };
}

/** List available properties/sites from the connected Google account (for the property picker). */
export async function listPropertiesAction(clientId: string, provider: IntegrationProvider): Promise<{ error?: string; properties?: { id: string; label: string }[] }> {
  const g = await guard(clientId);
  if ("error" in g) return { error: g.error };

  const integration = await prisma.integration.findUnique({ where: { clientId_provider: { clientId, provider } }, include: { account: true } });
  if (!integration?.account?.accessToken) return { error: "Not connected." };
  const token = decryptSecret(integration.account.accessToken);
  if (!token) return { error: "Stored token unreadable — reconnect required." };

  try {
    if (provider === "GOOGLE_SEARCH_CONSOLE") {
      const sites = await listGscSites(token);
      return { properties: sites.map((s) => ({ id: s.siteUrl, label: s.siteUrl })) };
    }
    if (provider === "GA4") {
      const props = await listGa4Properties(token);
      return { properties: props.map((p) => ({ id: p.property, label: `${p.displayName} (${p.property})` })) };
    }
    return { error: "Property listing not supported for this provider." };
  } catch (err) {
    return { error: err instanceof Error ? err.message.slice(0, 160) : "Failed to list properties." };
  }
}

export async function selectPropertyAction(clientId: string, provider: IntegrationProvider, propertyId: string): Promise<IntegrationState> {
  const g = await guard(clientId);
  if ("error" in g) return { error: g.error };
  await prisma.integration.update({ where: { clientId_provider: { clientId, provider } }, data: { propertyId } });
  await logActivity({ organizationId: g.access.user.organizationId, userId: g.access.user.id, clientId, action: "integration.select_property", meta: { provider, propertyId } });
  revalidatePath(`/c/${clientId}/settings`);
  return { ok: true };
}

/** Sync the current calendar month-to-date from the provider into the metric store. */
export async function syncNowAction(clientId: string, provider: IntegrationProvider): Promise<IntegrationState> {
  const g = await guard(clientId);
  if ("error" in g) return { error: g.error };

  const integration = await prisma.integration.findUnique({ where: { clientId_provider: { clientId, provider } } });
  if (!integration) return { error: "Integration not found." };

  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const result = await runSync(integration, start, now);

  await logActivity({ organizationId: g.access.user.organizationId, userId: g.access.user.id, clientId, action: "integration.sync", meta: { provider, ok: result.ok } });
  revalidatePath(`/c/${clientId}/settings`);
  revalidatePath(`/c/${clientId}/dashboard`);
  revalidatePath(`/c/${clientId}/seo`);
  return result.ok ? { ok: true, message: result.message } : { error: result.message };
}
