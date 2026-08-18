import { getMetric, formatMetricValue } from "@/lib/metrics";
import { formatPct } from "@/lib/utils";
import type { ReportSnapshot } from "@/lib/reports";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { format } from "date-fns";

function ChangeCell({ metricKey, pct }: { metricKey: string; pct: number | null }) {
  if (pct === null) return <span className="text-muted-foreground">—</span>;
  const dir = getMetric(metricKey)?.direction ?? "up_good";
  const improved = dir === "down_good" ? pct < 0 : pct > 0;
  const flat = Math.abs(pct) < 0.05;
  return <span className={flat ? "text-muted-foreground" : improved ? "text-success" : "text-danger"}>{formatPct(pct)}</span>;
}

export function ReportView({ snapshot, clientName }: { snapshot: ReportSnapshot; clientName: string }) {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-muted-foreground">{clientName} · Organic Growth</p>
        <h1 className="text-3xl font-bold tracking-tight">Growth Report</h1>
        <p className="mt-1 text-muted-foreground">{snapshot.periodLabel}</p>
      </div>

      {/* Executive summary */}
      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Executive summary — what changed?</h2>
        <Card className="p-5">
          <p className="text-sm leading-relaxed">{snapshot.executiveSummary}</p>
        </Card>
      </section>

      {/* KPI comparison table */}
      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">KPI summary</h2>
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">Metric</th>
                <th className="px-3 py-2.5 font-medium">Baseline</th>
                <th className="px-3 py-2.5 font-medium">Previous</th>
                <th className="px-3 py-2.5 font-medium">Current</th>
                <th className="px-3 py-2.5 font-medium">vs previous</th>
                <th className="px-3 py-2.5 font-medium">vs baseline</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.kpis.map((k) => {
                const def = getMetric(k.key);
                const f = (v: number | null) => (def ? formatMetricValue(def, v) : v ?? "—");
                return (
                  <tr key={k.key} className="border-b border-border/60 last:border-0">
                    <td className="px-4 py-2.5 font-medium">{k.label}</td>
                    <td className="px-3 py-2.5 tabular-nums text-muted-foreground">{f(k.baseline)}</td>
                    <td className="px-3 py-2.5 tabular-nums text-muted-foreground">{f(k.previous)}</td>
                    <td className="px-3 py-2.5 font-semibold tabular-nums">{k.current === null ? "—" : f(k.current)}</td>
                    <td className="px-3 py-2.5 tabular-nums"><ChangeCell metricKey={k.key} pct={k.changePrevPct} /></td>
                    <td className="px-3 py-2.5 tabular-nums"><ChangeCell metricKey={k.key} pct={k.changeBasePct} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-muted-foreground">Dashes indicate figures not yet connected or recorded — never estimated.</p>
      </section>

      {/* Keyword summary */}
      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Keyword positions</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {[
            ["Top 3", snapshot.keywords.top3],
            ["Top 10", snapshot.keywords.top10],
            ["Top 20", snapshot.keywords.top20],
            ["Quick wins", snapshot.keywords.quickWins],
            ["Moved up", snapshot.keywords.movedUp],
            ["Newly ranking", snapshot.keywords.newlyRanking],
          ].map(([label, value]) => (
            <Card key={label as string} className="p-4">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{value as number}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Work completed */}
      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Work completed</h2>
        {snapshot.workCompleted.length === 0 ? (
          <Card className="p-5"><p className="text-sm text-muted-foreground">No client-visible updates were published in this period.</p></Card>
        ) : (
          <Card className="divide-y divide-border">
            {snapshot.workCompleted.map((w, i) => (
              <div key={i} className="px-5 py-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">{w.title}</p>
                  <span className="text-xs text-muted-foreground">{format(new Date(w.date), "d MMM yyyy")}</span>
                </div>
                {w.body && <p className="mt-0.5 text-sm text-muted-foreground">{w.body}</p>}
              </div>
            ))}
          </Card>
        )}
      </section>

      <p className="text-center text-xs text-muted-foreground">
        Report generated {format(new Date(snapshot.generatedAt), "d MMM yyyy, HH:mm")} ·
        <Badge tone="muted" className="ml-1">Figures reflect data available at generation time</Badge>
      </p>
    </div>
  );
}
