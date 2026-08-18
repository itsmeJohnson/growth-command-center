import { Card } from "@/components/ui/card";
import { InfoDot, SourceTag } from "@/components/ui/misc";
import { MetricTrend } from "@/components/charts/metric-trend";
import { getMetric, formatMetricValue } from "@/lib/metrics";
import { pctChange, formatPct } from "@/lib/utils";
import type { MetricSeries } from "@/lib/seo";
import { format } from "date-fns";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

function Delta({ metricKey, current, base, label }: { metricKey: string; current: number; base: number | null; label: string }) {
  const def = getMetric(metricKey)!;
  if (base === null) return <span className="text-xs text-muted-foreground">{label}: —</span>;
  const pc = pctChange(current, base);
  if (pc === null) return <span className="text-xs text-muted-foreground">{label}: —</span>;
  const improved = def.direction === "down_good" ? pc < 0 : pc > 0;
  const flat = Math.abs(pc) < 0.05;
  const tone = flat ? "text-muted-foreground" : improved ? "text-success" : "text-danger";
  const Icon = flat ? Minus : pc > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${tone}`}>
      <Icon className="h-3.5 w-3.5" />
      {formatPct(pc)} <span className="font-normal text-muted-foreground">{label}</span>
    </span>
  );
}

export function SeoMetricPanel({ series }: { series: MetricSeries }) {
  const def = getMetric(series.key);
  if (!def) return null;
  const { current, previous, baseline, points } = series;
  const awaiting = current === null;

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium">{def.label}</span>
          <InfoDot text={def.tooltip} />
        </div>
        <SourceTag tracking={def.tracking} />
      </div>

      {awaiting ? (
        <div className="mt-3">
          <p className="text-2xl font-bold text-muted-foreground">—</p>
          <p className="mt-1 text-xs font-medium text-warning">
            {def.tracking === "auto" ? "Awaiting integration" : "No data recorded yet"}
          </p>
        </div>
      ) : (
        <>
          <div className="mt-3 flex items-baseline gap-3">
            <p className="text-2xl font-bold tabular-nums">{formatMetricValue(def, current)}</p>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            <Delta metricKey={series.key} current={current!} base={previous} label="vs previous" />
            <Delta metricKey={series.key} current={current!} base={baseline} label="vs baseline" />
          </div>
        </>
      )}

      {points.length >= 2 ? (
        <div className="mt-4">
          <MetricTrend
            data={points.map((p) => ({ label: format(p.periodEnd, "MMM"), value: p.value }))}
            invert={def.direction === "down_good"}
            height={140}
          />
        </div>
      ) : (
        <p className="mt-4 border-t border-border/60 pt-3 text-xs text-muted-foreground">
          {points.length === 1 ? "One period recorded — a trend line appears once there are two." : "No trend data yet."}
        </p>
      )}

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{def.explain(current)}</p>
    </Card>
  );
}
