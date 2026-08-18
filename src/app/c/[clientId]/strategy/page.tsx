import { requireClientAccess } from "@/lib/authz";
import { buildInsights, type Insight } from "@/lib/insights";
import { AiNarrative } from "@/components/ai-narrative";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState } from "@/components/ui/misc";
import { Lightbulb, TrendingUp, AlertTriangle, CheckCircle2, Info } from "lucide-react";

const KIND_META = {
  opportunity: { label: "Opportunity", tone: "info" as const, Icon: TrendingUp },
  watch: { label: "Needs attention", tone: "warning" as const, Icon: AlertTriangle },
  win: { label: "Win", tone: "success" as const, Icon: CheckCircle2 },
  info: { label: "Context", tone: "muted" as const, Icon: Info },
};

function InsightCard({ insight }: { insight: Insight }) {
  const meta = KIND_META[insight.kind];
  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
          meta.tone === "success" ? "bg-success/10 text-success" : meta.tone === "warning" ? "bg-warning/10 text-warning" : meta.tone === "info" ? "bg-accent/10 text-accent" : "bg-secondary text-muted-foreground"
        }`}>
          <meta.Icon className="h-4 w-4" />
        </span>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">{insight.title}</h3>
            <Badge tone={meta.tone}>{meta.label}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{insight.detail}</p>

          {/* Cited evidence — the real data this insight is based on (spec §25). */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {insight.evidence.map((e, i) => (
              <span key={i} className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/50 px-2 py-0.5 text-xs">
                <span className="text-muted-foreground">{e.label}:</span>
                <span className="font-medium tabular-nums">{e.value}</span>
              </span>
            ))}
          </div>

          {insight.recommendation && (
            <p className="mt-3 text-sm"><span className="font-medium">Recommended: </span><span className="text-muted-foreground">{insight.recommendation}</span></p>
          )}
        </div>
      </div>
    </Card>
  );
}

export default async function StrategyPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { client } = await requireClientAccess(clientId);
  const { insights, hasData } = await buildInsights(clientId);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><Lightbulb className="h-5 w-5 text-accent" /> Strategy &amp; Insights</h1>
        <p className="text-sm text-muted-foreground">
          Priorities for {client.name}, derived from your real data. Every insight cites the figures it's based on — nothing is estimated.
        </p>
      </div>

      {!hasData ? (
        <EmptyState
          title="Not enough data yet"
          description="Once metrics, keywords or leads are recorded, prioritised insights appear here — each linked to the underlying numbers."
        />
      ) : (
        <>
          <div className="rounded-md bg-secondary/60 px-4 py-2.5 text-xs text-muted-foreground">
            <strong className="text-foreground">How these are generated:</strong> automatically, from the data already in your portal (metrics, keywords, leads, content, answer-engine coverage). No numbers are invented.
          </div>

          <Card className="p-5">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Optional AI summary</h2>
            </div>
            <p className="mb-3 text-xs text-muted-foreground">Turn the insights below into a plain-language paragraph — grounded strictly on the same cited data.</p>
            <AiNarrative clientId={clientId} />
          </Card>

          <div className="space-y-3">
            {insights.map((i) => <InsightCard key={i.id} insight={i} />)}
          </div>
        </>
      )}
    </div>
  );
}
