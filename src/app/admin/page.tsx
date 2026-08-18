import Link from "next/link";
import { requireInternal, accessibleClientIds } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, SectionHeading, EmptyState } from "@/components/ui/misc";
import { formatInr } from "@/lib/utils";
import { ClientStatus } from "@prisma/client";
import { Plus, ArrowRight, LayoutDashboard } from "lucide-react";

const STATUS_TONE: Record<ClientStatus, "success" | "info" | "warning" | "muted"> = {
  ACTIVE: "success",
  ONBOARDING: "info",
  PAUSED: "warning",
  CHURNED: "muted",
};

export default async function AdminClientsPage() {
  const user = await requireInternal();
  const ids = await accessibleClientIds(user);

  const clients = await prisma.client.findMany({
    where: { id: { in: ids } },
    orderBy: [{ createdAt: "asc" }],
    include: {
      clientPackage: { include: { package: true } },
      _count: { select: { services: { where: { isEnabled: true } }, memberships: true } },
    },
  });

  return (
    <div>
      <SectionHeading
        title="Clients"
        description="Every client you manage. Data is isolated per client and per organisation."
        action={
          Can.createClient(user.role) ? (
            <Link href="/admin/clients/new">
              <Button>
                <Plus className="h-4 w-4" /> New client
              </Button>
            </Link>
          ) : null
        }
      />

      {clients.length === 0 ? (
        <EmptyState
          title="No clients yet"
          description="Create your first client to establish a baseline and start tracking growth."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {clients.map((c) => (
            <Card key={c.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{c.name}</h3>
                    {c.isDemo && <Badge tone="warning">DEMO</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{c.industry ?? "Industry not set"}</p>
                </div>
                <Badge tone={STATUS_TONE[c.status]}>{c.status.replace("_", " ").toLowerCase()}</Badge>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">Package</dt>
                  <dd className="font-medium">{c.clientPackage?.package.name ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Monthly</dt>
                  <dd className="font-medium">{formatInr(c.clientPackage?.priceInr)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Services</dt>
                  <dd className="font-medium">{c._count.services} active</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Users</dt>
                  <dd className="font-medium">{c._count.memberships}</dd>
                </div>
              </dl>

              <div className="mt-5 flex items-center gap-2 border-t border-border pt-4">
                <Link href={`/c/${c.id}/dashboard`} className="flex-1">
                  <Button variant="outline" size="sm" className="w-full">
                    <LayoutDashboard className="h-3.5 w-3.5" /> Dashboard
                  </Button>
                </Link>
                <Link href={`/admin/clients/${c.id}`} className="flex-1">
                  <Button variant="secondary" size="sm" className="w-full">
                    Configure <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
