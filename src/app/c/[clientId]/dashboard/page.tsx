import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { isInternal } from "@/lib/rbac";
import { getClientKpis } from "@/lib/dashboard";
import { DASHBOARD_KPI_KEYS } from "@/lib/metrics";
import { KpiCard } from "@/components/kpi-card";
import { TrafficFunnel, type FunnelStage } from "@/components/traffic-funnel";
import { DateRangeSelector } from "@/components/date-range-selector";
import { UpdateComposer } from "@/components/update-composer";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState } from "@/components/ui/misc";
import { formatDistanceToNow } from "date-fns";
import { Sparkles, Megaphone } from "lucide-react";

export default async function DashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ clientId: string }>;
  searchParams: Promise<{ range?: string }>;
}) {
  const { clientId } = await params;
  const { range = "28d" } = await searchParams;
  const { user, client } = await requireClientAccess(clientId);
  const staff = isInternal(user.role);

  const [kpis, baseline, updates] = await Promise.all([
    getClientKpis(clientId, DASHBOARD_KPI_KEYS),
    prisma.baseline.findUnique({ where: { clientId } }),
    prisma.clientUpdate.findMany({
      // Staff see internal-only updates too; clients see only client-visible ones.
      where: { clientId, ...(staff ? {} : { isClientVisible: true }) },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);

  // "What changed?" — only from data we actually have (spec §7: never fabricate).
  const withChange = kpis.filter((k) => k.current !== null && k.previous !== null);
  const hasLiveData = kpis.some((k) => k.current !== null);

  const funnel: FunnelStage[] = [
    { label: "Search Impressions", description: "Times you appeared in Google", value: kpiVal(kpis, "search_impressions"), tracking: "auto" },
    { label: "Search Clicks", description: "Clicks to your website from Google", value: kpiVal(kpis, "organic_clicks"), tracking: "auto" },
    { label: "Website Visitors", description: "People who reached your site", value: kpiVal(kpis, "organic_users"), tracking: "auto" },
    { label: "Enquiries", description: "Calls, forms & WhatsApp", value: kpiVal(kpis, "organic_leads"), tracking: "manual" },
    { label: "Qualified Leads", description: "Genuine fits for your services", value: kpiVal(kpis, "qualified_leads"), tracking: "manual" },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{client.name}</h1>
          <p className="text-sm text-muted-foreground">Organic Growth Dashboard</p>
        </div>
        <DateRangeSelector current={range} />
      </div>

      {/* 1 · How are we doing? — KPIs */}
      <section>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">How are we doing?</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((k) => (
            <KpiCard key={k.def.key} kpi={k} />
          ))}
        </div>
      </section>

      {/* 2 · What changed? — executive summary */}
      <section>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">What changed?</h2>
        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent/10 text-accent">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="text-sm leading-relaxed">
              {!hasLiveData ? (
                <p className="text-muted-foreground">
                  <span className="font-medium text-foreground">Not enough data yet.</span> Once Google Search Console
                  and Analytics are connected{baseline?.isLocked ? "" : " and the baseline is locked"}, this space will
                  summarise exactly what moved this period — in plain language, drawn only from your real numbers.
                </p>
              ) : withChange.length === 0 ? (
                <p className="text-muted-foreground">
                  We have current data, but not yet a full previous period to compare against. A “what changed” summary
                  appears once there are two comparable periods.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {withChange.slice(0, 4).map((k) => (
                    <li key={k.def.key}>{k.def.explain(k.current)}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Card>
      </section>

      {/* 3 · Funnel */}
      <section>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
          Visibility → Traffic → Enquiries → Business outcome
        </h2>
        <TrafficFunnel stages={funnel} />
      </section>

      {/* 4 · What did we do? */}
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <Megaphone className="h-4 w-4" /> What did we do?
        </h2>
        {staff && <UpdateComposer clientId={clientId} />}
        {updates.length === 0 ? (
          <EmptyState
            title="No updates published yet"
            description="Completed work and milestones will appear here as a running record for the client."
          />
        ) : (
          <Card className="divide-y divide-border">
            {updates.map((u) => (
              <div key={u.id} className="px-5 py-3" data-internal-only={!u.isClientVisible ? "true" : undefined}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium">{u.title}</p>
                    {!u.isClientVisible && <Badge tone="muted">internal</Badge>}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {formatDistanceToNow(u.createdAt, { addSuffix: true })}
                  </span>
                </div>
                {u.body && <p className="mt-0.5 text-sm text-muted-foreground">{u.body}</p>}
              </div>
            ))}
          </Card>
        )}
      </section>

      <p className="text-center text-xs text-muted-foreground">
        {baseline?.isLocked ? (
          <>Baseline locked — every figure can be compared against Day 0.</>
        ) : (
          <Badge tone="warning">Baseline not locked yet</Badge>
        )}
      </p>
    </div>
  );
}

function kpiVal(kpis: Awaited<ReturnType<typeof getClientKpis>>, key: string): number | null {
  return kpis.find((k) => k.def.key === key)?.current ?? null;
}
