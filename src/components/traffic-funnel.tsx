import { Card } from "@/components/ui/card";
import { SourceTag } from "@/components/ui/misc";
import { formatNumber } from "@/lib/utils";

export interface FunnelStage {
  label: string;
  description: string;
  value: number | null;
  tracking: "auto" | "manual";
}

/**
 * Visibility → Traffic → Engagement → Enquiries → Qualified → Outcome (spec §8).
 * Each stage shows whether it is tracked automatically or entered manually. Missing
 * values render as "Not connected" rather than zero.
 */
export function TrafficFunnel({ stages }: { stages: FunnelStage[] }) {
  const max = Math.max(1, ...stages.map((s) => s.value ?? 0));
  return (
    <Card className="p-5">
      <div className="mb-4">
        <h3 className="text-sm font-semibold">Your growth funnel</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          How search visibility turns into real business outcomes.
        </p>
      </div>
      <div className="space-y-1.5">
        {stages.map((s, i) => {
          const width = s.value !== null ? Math.max(8, (s.value / max) * 100) : 8;
          return (
            <div key={s.label} className="flex items-center gap-3">
              <div className="flex-1">
                <div
                  className="relative flex items-center rounded-md bg-accent/10 px-3 py-2.5"
                  style={{ width: `${width}%`, minWidth: "220px" }}
                >
                  <div className="flex-1">
                    <p className="text-sm font-medium">{s.label}</p>
                    <p className="text-[11px] text-muted-foreground">{s.description}</p>
                  </div>
                  <div className="text-right">
                    {s.value !== null ? (
                      <p className="text-sm font-bold tabular-nums">{formatNumber(s.value)}</p>
                    ) : (
                      <p className="text-[11px] font-medium text-warning">Not connected</p>
                    )}
                  </div>
                </div>
              </div>
              <div className="w-36 shrink-0">
                <SourceTag tracking={s.tracking} />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
