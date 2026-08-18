import { Card } from "@/components/ui/card";
import { InfoDot, SourceTag } from "@/components/ui/misc";
import { formatMetricValue } from "@/lib/metrics";
import { pctChange, formatPct } from "@/lib/utils";
import type { KpiData } from "@/lib/dashboard";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

function Trend({ def, current, previous }: { def: KpiData["def"]; current: number; previous: number }) {
  const pc = pctChange(current, previous);
  if (pc === null) return null;
  // For "down_good" metrics (e.g. average position) a decrease is an improvement.
  const improved = def.direction === "down_good" ? pc < 0 : pc > 0;
  const flat = Math.abs(pc) < 0.05;
  const tone = flat ? "text-muted-foreground" : improved ? "text-success" : "text-danger";
  const Icon = flat ? Minus : pc > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${tone}`}>
      <Icon className="h-3.5 w-3.5" />
      {formatPct(Math.abs(pc))} vs previous
    </span>
  );
}

export function KpiCard({ kpi }: { kpi: KpiData }) {
  const { def, current, previous, baseline, awaiting } = kpi;
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">{def.label}</span>
          <InfoDot text={def.tooltip} />
        </div>
        <SourceTag tracking={def.tracking} />
      </div>

      {awaiting ? (
        <div className="mt-3">
          <p className="text-2xl font-bold text-muted-foreground">—</p>
          <p className="mt-1 text-xs font-medium text-warning">
            {def.tracking === "auto" ? "Awaiting integration" : "Baseline pending / not tracked yet"}
          </p>
        </div>
      ) : (
        <div className="mt-3">
          <p className="text-2xl font-bold tabular-nums">{formatMetricValue(def, current)}</p>
          <div className="mt-1 flex items-center gap-3">
            {previous !== null && <Trend def={def} current={current!} previous={previous} />}
          </div>
        </div>
      )}

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{def.explain(current)}</p>

      {baseline !== null && (
        <p className="mt-2 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
          Baseline (Day 0): <span className="font-medium text-foreground">{formatMetricValue(def, baseline)}</span>
          {current !== null &&
            (() => {
              const pc = pctChange(current, baseline);
              return pc === null ? null : <> · {formatPct(pc)} since baseline</>;
            })()}
        </p>
      )}
    </Card>
  );
}
