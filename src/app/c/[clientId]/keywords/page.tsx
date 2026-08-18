import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { computeBuckets } from "@/lib/keywords";
import { KeywordManager, type KeywordDTO } from "@/components/keyword-manager";
import { Card } from "@/components/ui/card";
import { InfoDot } from "@/components/ui/misc";

function StatCard({ label, value, tone = "", hint }: { label: string; value: number; tone?: string; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-1.5">
        <p className="text-xs text-muted-foreground">{label}</p>
        {hint && <InfoDot text={hint} />}
      </div>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${tone}`}>{value}</p>
    </Card>
  );
}

export default async function KeywordsPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client } = await requireClientAccess(clientId);

  const keywords = await prisma.keyword.findMany({
    where: { clientId },
    orderBy: [{ currentPosition: { sort: "asc", nulls: "last" } }, { keyword: "asc" }],
  });
  const buckets = computeBuckets(keywords);
  const canManage = Can.manageKeywords(user.role);

  const dtos: KeywordDTO[] = keywords.map((k) => ({
    id: k.id,
    keyword: k.keyword,
    intent: k.intent,
    category: k.category,
    targetUrl: k.targetUrl,
    priority: k.priority,
    status: k.status,
    currentPosition: k.currentPosition,
    previousPosition: k.previousPosition,
    baselinePosition: k.baselinePosition,
    bestPosition: k.bestPosition,
    searchVolume: k.searchVolume,
    difficulty: k.difficulty,
    notes: k.notes,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Keywords</h1>
        <p className="text-sm text-muted-foreground">
          The search terms we&rsquo;re working to rank {client.name} for, and where you stand on each.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Top 3" value={buckets.top3} tone="text-success" hint="Ranking in Google's top 3 results." />
        <StatCard label="Top 10" value={buckets.top10} tone="text-success" hint="On page one of Google." />
        <StatCard label="Top 20" value={buckets.top20} hint="Within the first two pages." />
        <StatCard label="Top 50" value={buckets.top50} />
        <StatCard label="Quick wins" value={buckets.quickWins} tone="text-accent" hint="Positions 11–20 — closest to page one, our next opportunity." />
        <StatCard label="Not ranking" value={buckets.notRanking} tone="text-muted-foreground" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Moved up" value={buckets.movedUp} tone="text-success" />
        <StatCard label="Moved down" value={buckets.movedDown} tone="text-danger" />
        <StatCard label="Newly ranking" value={buckets.newlyRanking} tone="text-accent" />
        <StatCard label="Dropped" value={buckets.dropped} tone="text-danger" />
      </div>

      <KeywordManager clientId={clientId} keywords={dtos} canManage={canManage} />
    </div>
  );
}
