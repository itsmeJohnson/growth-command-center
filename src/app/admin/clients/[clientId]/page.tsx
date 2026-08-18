import Link from "next/link";
import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can, SERVICE_META, ALL_SERVICES, ROLE_LABELS } from "@/lib/rbac";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, SectionHeading } from "@/components/ui/misc";
import { ServiceToggle } from "@/components/service-toggle";
import { formatInr } from "@/lib/utils";
import { ArrowLeft, LayoutDashboard, LockKeyhole, Unlock, LineChart } from "lucide-react";

export default async function ClientConfigPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client } = await requireClientAccess(clientId);

  const [services, clientPackage, memberships, baseline] = await Promise.all([
    prisma.clientService.findMany({ where: { clientId } }),
    prisma.clientPackage.findUnique({ where: { clientId }, include: { package: true } }),
    prisma.clientUser.findMany({ where: { clientId }, include: { user: true } }),
    prisma.baseline.findUnique({ where: { clientId }, include: { metrics: true } }),
  ]);

  const serviceMap = new Map(services.map((s) => [s.type, s]));
  const canEdit = Can.editClientConfig(user.role);
  const baselineDone = baseline?.metrics.filter((m) => m.isAvailable).length ?? 0;

  return (
    <div>
      <Link href="/admin" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to clients
      </Link>

      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{client.name}</h1>
            {client.isDemo && <Badge tone="warning">DEMO</Badge>}
            <Badge tone={client.status === "ACTIVE" ? "success" : "info"}>
              {client.status.replace("_", " ").toLowerCase()}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {client.website ?? "No website set"} · {client.industry ?? "Industry not set"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {Can.manageMetrics(user.role) && (
            <Link href={`/admin/clients/${clientId}/metrics`}>
              <Button variant="secondary">
                <LineChart className="h-4 w-4" /> Record metrics
              </Button>
            </Link>
          )}
          <Link href={`/c/${clientId}/dashboard`}>
            <Button variant="outline">
              <LayoutDashboard className="h-4 w-4" /> Open dashboard
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Package */}
        <Card className="p-5">
          <SectionHeading title="Package" description="Only Super Admin can change pricing." />
          {clientPackage ? (
            <div className="space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-lg font-semibold">{clientPackage.package.name}</span>
                <span className="text-lg font-bold">{formatInr(clientPackage.priceInr)}<span className="text-xs font-normal text-muted-foreground">/mo</span></span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Content assets / mo</p>
                  <p className="font-medium">{clientPackage.limitOverride ?? clientPackage.contentLimit}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Video assets / mo</p>
                  <p className="font-medium">{clientPackage.videoLimit}</p>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No package assigned.</p>
          )}
        </Card>

        {/* Baseline */}
        <Card className="p-5">
          <SectionHeading title="Baseline (Day 0)" />
          <div className="flex items-center gap-2">
            {baseline?.isLocked ? (
              <Badge tone="success" className="gap-1"><LockKeyhole className="h-3 w-3" /> Locked · immutable</Badge>
            ) : (
              <Badge tone="warning" className="gap-1"><Unlock className="h-3 w-3" /> Draft · editable</Badge>
            )}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {baselineDone} of {baseline?.metrics.length ?? 0} metrics recorded.
          </p>
          {canEdit && (
            <Link href={`/admin/clients/${clientId}/baseline`} className="mt-4 inline-block">
              <Button variant="secondary" size="sm">{baseline?.isLocked ? "View baseline" : "Record baseline"}</Button>
            </Link>
          )}
        </Card>

        {/* Users */}
        <Card className="p-5">
          <SectionHeading title="Users" />
          <ul className="space-y-2">
            {memberships.map((m) => (
              <li key={m.id} className="flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium">{m.user.name}</p>
                  <p className="text-xs text-muted-foreground">{m.user.email}</p>
                </div>
                <Badge tone="muted">{ROLE_LABELS[m.role]}</Badge>
              </li>
            ))}
            {memberships.length === 0 && <p className="text-sm text-muted-foreground">No users yet.</p>}
          </ul>
        </Card>
      </div>

      {/* Services */}
      <Card className="mt-6 p-5">
        <SectionHeading
          title="Services"
          description="Enabled services appear in the client's navigation and reports. Disabled ones are hidden entirely."
        />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_SERVICES.map((type) => {
            const svc = serviceMap.get(type);
            return (
              <ServiceToggle
                key={type}
                clientId={clientId}
                type={type}
                label={SERVICE_META[type].short}
                isAddOn={svc?.isAddOn ?? false}
                enabled={svc?.isEnabled ?? false}
                disabled={!canEdit}
              />
            );
          })}
        </div>
        {!canEdit && <p className="mt-3 text-xs text-muted-foreground">You have read-only access to service configuration.</p>}
      </Card>
    </div>
  );
}
