import Link from "next/link";
import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { isInternal } from "@/lib/rbac";
import { visibleNav, NAV_SECTIONS } from "@/lib/navigation";
import { ClientSidebar, type FlatNavItem } from "@/components/app-shell/client-sidebar";
import { PresentationToggle } from "@/components/app-shell/presentation-toggle";
import { DemoBanner } from "@/components/demo-banner";
import { UserChip } from "@/components/user-chip";
import { Badge } from "@/components/ui/misc";
import type { ServiceType } from "@prisma/client";
import { ArrowLeft } from "lucide-react";

export default async function ClientLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ clientId: string }>;
}) {
  const { clientId } = await params;
  const { user, client, isReadOnly } = await requireClientAccess(clientId);

  const services = await prisma.clientService.findMany({
    where: { clientId, isEnabled: true },
    select: { type: true },
  });
  const enabled = services.map((s) => s.type as ServiceType);

  const items: FlatNavItem[] = visibleNav(enabled).map((i) => ({
    key: i.key,
    label: i.label,
    href: i.href(clientId),
    section: i.section,
  }));

  return (
    <div className="min-h-screen">
      {client.isDemo && <DemoBanner />}
      <div className="flex">
        <ClientSidebar items={items} sections={NAV_SECTIONS} clientName={client.name} />
        <div className="flex min-h-screen flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-card/80 px-6 backdrop-blur">
            <div className="flex items-center gap-3">
              {isInternal(user.role) && (
                <Link
                  href="/admin"
                  data-internal-only="true"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Internal
                </Link>
              )}
              <span className="text-sm font-medium">{client.name}</span>
              {isReadOnly && <Badge tone="muted">Read-only</Badge>}
            </div>
            <div className="flex items-center gap-4">
              <PresentationToggle />
              <div data-internal-only="true">
                <UserChip name={user.name ?? "User"} email={user.email ?? ""} role={user.role} />
              </div>
            </div>
          </header>
          <main className="flex-1 px-6 py-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
