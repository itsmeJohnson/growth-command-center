import Link from "next/link";
import { redirect } from "next/navigation";
import { requireClientAccess } from "@/lib/authz";
import { Can } from "@/lib/rbac";
import { getSnapshotPeriods } from "@/lib/seo";
import { BASELINE_METRIC_KEYS } from "@/lib/metrics";
import { MetricEntryForm } from "@/components/metric-entry-form";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { format } from "date-fns";
import { ArrowLeft } from "lucide-react";

const SOURCE_LABEL: Record<string, string> = {
  MANUAL: "Manual",
  GOOGLE_SEARCH_CONSOLE: "Search Console",
  GA4: "GA4",
  GOOGLE_BUSINESS_PROFILE: "GBP",
  CRM: "CRM",
  IMPORTED_CSV: "CSV",
};

export default async function MetricsPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client } = await requireClientAccess(clientId);
  if (!Can.manageMetrics(user.role)) redirect(`/admin/clients/${clientId}`);

  const periods = await getSnapshotPeriods(clientId);

  return (
    <div className="mx-auto max-w-4xl">
      <Link href={`/admin/clients/${clientId}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to {client.name}
      </Link>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Record metrics — {client.name}</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Add a monthly snapshot of real figures. These drive the dashboard KPIs, SEO trends and report snapshots.
        When Google integrations land (Phase 4), the same store is populated automatically.
      </p>

      <MetricEntryForm clientId={clientId} metricKeys={[...BASELINE_METRIC_KEYS]} />

      <div className="mt-10">
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Recorded periods</h2>
        {periods.length === 0 ? (
          <p className="text-sm text-muted-foreground">No snapshots recorded yet.</p>
        ) : (
          <Card className="divide-y divide-border">
            {periods.map((p) => (
              <div key={p.periodEnd.toISOString()} className="flex items-center justify-between px-5 py-3 text-sm">
                <div>
                  <span className="font-medium">
                    {format(p.periodStart, "d MMM yyyy")} – {format(p.periodEnd, "d MMM yyyy")}
                  </span>
                  <span className="ml-2 text-muted-foreground">{p.count} metrics</span>
                </div>
                <Badge tone="muted">{SOURCE_LABEL[p.source] ?? p.source}</Badge>
              </div>
            ))}
          </Card>
        )}
      </div>
    </div>
  );
}
