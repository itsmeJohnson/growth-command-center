import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can, SERVICE_META } from "@/lib/rbac";
import { isGoogleConfigured, PROVIDER_LABEL } from "@/lib/integrations/config";
import { IntegrationCard, type IntegrationView } from "@/components/integration-card";
import { Card } from "@/components/ui/card";
import { Badge, SectionHeading } from "@/components/ui/misc";
import { formatInr } from "@/lib/utils";
import type { ServiceType, IntegrationProvider } from "@prisma/client";

const MANAGED_PROVIDERS: IntegrationProvider[] = ["GOOGLE_SEARCH_CONSOLE", "GA4", "GOOGLE_BUSINESS_PROFILE"];
const AUTO_SYNC = new Set<IntegrationProvider>(["GOOGLE_SEARCH_CONSOLE", "GA4"]);

export default async function SettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ clientId: string }>;
  searchParams: Promise<{ connected?: string; error?: string }>;
}) {
  const { clientId } = await params;
  const { connected, error } = await searchParams;
  const { user, client } = await requireClientAccess(clientId);
  const canManage = Can.editClientConfig(user.role);

  const [services, clientPackage, integrations] = await Promise.all([
    prisma.clientService.findMany({ where: { clientId, isEnabled: true } }),
    prisma.clientPackage.findUnique({ where: { clientId }, include: { package: true } }),
    prisma.integration.findMany({ where: { clientId } }),
  ]);

  const byProvider = new Map(integrations.map((i) => [i.provider, i]));
  const configured = isGoogleConfigured();

  const views: IntegrationView[] = MANAGED_PROVIDERS.map((provider) => {
    const i = byProvider.get(provider);
    return {
      provider,
      label: PROVIDER_LABEL[provider],
      status: i?.status ?? "NOT_CONNECTED",
      propertyId: i?.propertyId ?? null,
      lastSyncedAt: i?.lastSyncedAt ? i.lastSyncedAt.toISOString() : null,
      lastError: i?.lastError ?? null,
      supportsAutoSync: AUTO_SYNC.has(provider),
    };
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Your plan, active services and data connections.</p>
      </div>

      {connected && <p className="rounded-md bg-success/10 px-4 py-2.5 text-sm text-success">Connected {PROVIDER_LABEL[connected] ?? connected}. Select a property, then Sync now.</p>}
      {error && <p className="rounded-md bg-danger/10 px-4 py-2.5 text-sm text-danger">Connection problem: {error.replace(/_/g, " ")}.</p>}

      <Card className="p-5">
        <SectionHeading title="Your plan" />
        {clientPackage ? (
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold">{clientPackage.package.name}</p>
              <p className="text-sm text-muted-foreground">
                {clientPackage.limitOverride ?? clientPackage.contentLimit} content assets/month
                {clientPackage.videoLimit > 0 ? ` · ${clientPackage.videoLimit} videos/month` : ""}
              </p>
            </div>
            <p className="text-xl font-bold">{formatInr(clientPackage.priceInr)}<span className="text-sm font-normal text-muted-foreground">/mo</span></p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No package assigned.</p>
        )}
      </Card>

      <Card className="p-5">
        <SectionHeading title="Active services" description="Only these modules appear in your navigation." />
        <div className="flex flex-wrap gap-1.5">
          {services.map((s) => <Badge key={s.id} tone="info">{SERVICE_META[s.type as ServiceType].short}</Badge>)}
        </div>
      </Card>

      <div>
        <SectionHeading
          title="Data connections"
          description="Real figures appear only when these are connected. Nothing is ever fabricated."
        />
        {canManage && !configured && (
          <p className="mb-3 rounded-md bg-warning/10 px-3 py-2 text-xs text-warning">
            Google OAuth is not configured on this server yet. Once <code>GOOGLE_CLIENT_ID</code> / <code>GOOGLE_CLIENT_SECRET</code> are set, the Connect buttons initiate the official OAuth flow.
          </p>
        )}
        <div className="grid gap-3">
          {views.map((v) => (
            <IntegrationCard key={v.provider} clientId={clientId} view={v} configured={configured} canManage={canManage} />
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Tokens are encrypted at rest and never exposed to the browser. Only read-only scopes are requested. {client.isDemo ? "This is a demo account." : ""}
        </p>
      </div>
    </div>
  );
}
