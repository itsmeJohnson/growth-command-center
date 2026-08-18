import Link from "next/link";
import { requireClientAccess } from "@/lib/authz";
import { isInternal } from "@/lib/rbac";
import { getMetricSeries } from "@/lib/seo";
import { SeoMetricPanel } from "@/components/seo/metric-panel";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { LineChart, Globe, Smartphone, FileText, Search, SlidersHorizontal } from "lucide-react";

const SEO_KEYS = ["organic_clicks", "search_impressions", "ctr", "avg_position", "organic_users", "indexed_pages"];

export default async function SeoPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client } = await requireClientAccess(clientId);
  const series = await getMetricSeries(clientId, SEO_KEYS);
  const hasData = SEO_KEYS.some((k) => series[k]?.current !== null);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <LineChart className="h-5 w-5 text-accent" /> SEO Performance
          </h1>
          <p className="text-sm text-muted-foreground">
            {client.name}&rsquo;s organic search performance, compared with the previous period and Day-0 baseline.
          </p>
        </div>
        {isInternal(user.role) && (
          <Link href={`/admin/clients/${clientId}/metrics`} data-internal-only="true">
            <Button variant="outline" size="sm">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Record metrics
            </Button>
          </Link>
        )}
      </div>

      {!hasData && (
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">No SEO data recorded yet.</span> Once Search Console is
            connected (Phase 4) or a monthly snapshot is recorded, these panels populate with real figures — never
            placeholder numbers.
          </p>
        </Card>
      )}

      <section>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SEO_KEYS.map((k) => series[k] && <SeoMetricPanel key={k} series={series[k]} />)}
        </div>
      </section>

      {/* Sections that require Search Console (Phase 4) — honest placeholders, no fake rows. */}
      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <FileText className="h-4 w-4 text-muted-foreground" /> Top pages
          </h3>
          <EmptyState title="Awaiting Search Console" description="Your best-performing pages appear here once Google Search Console is connected in Phase 4." />
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Search className="h-4 w-4 text-muted-foreground" /> Top queries
          </h3>
          <EmptyState title="Awaiting Search Console" description="The search terms bringing you traffic appear here once Google Search Console is connected." />
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Smartphone className="h-4 w-4 text-muted-foreground" /> Device breakdown
          </h3>
          <EmptyState title="Awaiting Search Console" description="Mobile vs desktop split appears here once connected." />
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Globe className="h-4 w-4 text-muted-foreground" /> Country breakdown
          </h3>
          <EmptyState title="Awaiting Search Console" description="Where your searchers are appears here once connected." />
        </Card>
      </section>

      <p className="text-center text-xs text-muted-foreground">
        {series.avg_position?.baseline !== null || hasData ? (
          <Badge tone="info">Comparisons shown against previous period and locked baseline</Badge>
        ) : (
          <Badge tone="warning">Lock the baseline to enable “since baseline” comparisons</Badge>
        )}
      </p>
    </div>
  );
}
