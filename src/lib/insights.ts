import { prisma } from "@/lib/prisma";
import { getMetricSeries } from "@/lib/seo";
import { getMetric } from "@/lib/metrics";
import { computeBuckets } from "@/lib/keywords";
import { computeLeadStats } from "@/lib/leads";
import { getContentUsage } from "@/lib/content";
import { pctChange } from "@/lib/utils";

// Every insight is grounded in real data and carries the exact figures it was derived from,
// so nothing is ever fabricated (spec §25). The same `evidence` bundle is what an optional
// LLM narrative is grounded on — the model is only ever allowed to reference these numbers.

export type InsightKind = "win" | "opportunity" | "watch" | "info";

export interface Insight {
  id: string;
  kind: InsightKind;
  title: string;
  detail: string;
  /** The underlying data points this insight cites. */
  evidence: { label: string; value: string }[];
  recommendation?: string;
}

export interface InsightsResult {
  insights: Insight[];
  hasData: boolean;
  /** Compact, plain-text data bundle used to ground an optional AI narrative. */
  evidenceText: string;
}

const SEO_KEYS = ["organic_clicks", "search_impressions", "ctr", "avg_position", "organic_users"];

export async function buildInsights(clientId: string): Promise<InsightsResult> {
  const [series, keywords, leadsRaw, contentUsage, aeoTargets] = await Promise.all([
    getMetricSeries(clientId, SEO_KEYS),
    prisma.keyword.findMany({ where: { clientId } }),
    prisma.lead.findMany({ where: { clientId }, select: { status: true, source: true } }),
    getContentUsage(clientId),
    prisma.aeoTarget.findMany({ where: { clientId } }),
  ]);

  const insights: Insight[] = [];
  const buckets = computeBuckets(keywords);
  const leads = computeLeadStats(leadsRaw);

  // 1) Metric movements (biggest improvement + any decline) — grounded in current/previous.
  for (const key of SEO_KEYS) {
    const s = series[key];
    const def = getMetric(key);
    if (!s || !def || s.current === null || s.previous === null) continue;
    const pc = pctChange(s.current, s.previous);
    if (pc === null || Math.abs(pc) < 5) continue;
    const improved = def.direction === "down_good" ? pc < 0 : pc > 0;
    insights.push({
      id: `metric-${key}`,
      kind: improved ? "win" : "watch",
      title: `${def.label} ${improved ? "improved" : "declined"} ${Math.abs(pc).toFixed(0)}%`,
      detail: def.explain(s.current),
      evidence: [
        { label: "Previous", value: String(s.previous) },
        { label: "Current", value: String(s.current) },
        { label: "Change", value: `${pc > 0 ? "+" : ""}${pc.toFixed(1)}%` },
      ],
      recommendation: improved ? "Keep reinforcing what's working here." : "Investigate what changed this period.",
    });
  }

  // 2) Quick-win keywords (positions 11–20) — closest to page one.
  const quickWins = keywords.filter((k) => k.currentPosition !== null && k.currentPosition >= 11 && k.currentPosition <= 20);
  if (quickWins.length > 0) {
    insights.push({
      id: "kw-quickwins",
      kind: "opportunity",
      title: `${quickWins.length} keyword${quickWins.length === 1 ? "" : "s"} are one step from page one`,
      detail: "These rank on page 2 (positions 11–20). Small on-page and internal-link improvements often move them to page 1.",
      evidence: quickWins.slice(0, 5).map((k) => ({ label: k.keyword, value: `#${k.currentPosition}` })),
      recommendation: "Prioritise on-page optimisation and internal links for these pages.",
    });
  }

  // 3) Keywords close to the top 3 (positions 4–10).
  const nearTop3 = keywords.filter((k) => k.currentPosition !== null && k.currentPosition >= 4 && k.currentPosition <= 10);
  if (nearTop3.length > 0) {
    insights.push({
      id: "kw-neartop3",
      kind: "opportunity",
      title: `${nearTop3.length} keyword${nearTop3.length === 1 ? "" : "s"} could reach the top 3`,
      detail: "Already on page one, but the top 3 results capture most clicks.",
      evidence: nearTop3.slice(0, 5).map((k) => ({ label: k.keyword, value: `#${k.currentPosition}` })),
      recommendation: "Strengthen content depth and authority for these terms.",
    });
  }

  // 4) Dropped keywords need attention.
  if (buckets.dropped > 0) {
    insights.push({
      id: "kw-dropped",
      kind: "watch",
      title: `${buckets.dropped} keyword${buckets.dropped === 1 ? "" : "s"} dropped out of ranking`,
      detail: "These were ranking previously and are no longer tracked in results.",
      evidence: [{ label: "Dropped", value: String(buckets.dropped) }],
      recommendation: "Review these pages for content or technical regressions.",
    });
  }

  // 5) Lead conversion signal.
  if (leads.valid > 0 && leads.qualificationRate !== null) {
    const qr = Math.round(leads.qualificationRate * 100);
    const cr = leads.conversionRate !== null ? Math.round(leads.conversionRate * 100) : null;
    if (leads.qualified > 0 && cr !== null && cr < qr / 2) {
      insights.push({
        id: "lead-dropoff",
        kind: "watch",
        title: "Qualified leads aren't converting at the same rate",
        detail: "A healthy share of leads qualify, but fewer convert — the drop-off is later in the journey.",
        evidence: [
          { label: "Qualified", value: `${leads.qualified} (${qr}%)` },
          { label: "Converted", value: `${leads.converted} (${cr}%)` },
        ],
        recommendation: "Investigate the counselling → admission step.",
      });
    }
    insights.push({
      id: "lead-organic",
      kind: "info",
      title: `${leads.organic} of ${leads.total} leads came from organic sources`,
      detail: "Organic search, maps, referral and direct contributed these enquiries.",
      evidence: [
        { label: "Organic leads", value: String(leads.organic) },
        { label: "Organic qualified", value: String(leads.organicQualified) },
      ],
    });
  }

  // 6) Content package usage.
  if (contentUsage.limit > 0 && contentUsage.atLimit) {
    insights.push({
      id: "content-limit",
      kind: "watch",
      title: "Monthly content allowance reached",
      detail: `You've committed ${contentUsage.used} of ${contentUsage.limit} content assets this month.`,
      evidence: [{ label: "Used", value: `${contentUsage.used}/${contentUsage.limit}` }],
      recommendation: "Plan next month's calendar or consider a package upgrade.",
    });
  }

  // 7) AEO opportunities.
  const aeoInProgress = aeoTargets.filter((a) => a.status === "IN_PROGRESS" || a.status === "NOT_PRESENT").length;
  const aeoCited = aeoTargets.filter((a) => a.status === "CITED").length;
  if (aeoTargets.length > 0) {
    insights.push({
      id: "aeo",
      kind: aeoInProgress > 0 ? "opportunity" : "win",
      title: aeoInProgress > 0 ? `${aeoInProgress} answer-engine question${aeoInProgress === 1 ? "" : "s"} still to win` : "Strong answer-engine coverage",
      detail: "Being cited by AI answer engines drives visibility beyond the classic 10 blue links.",
      evidence: [
        { label: "Cited", value: String(aeoCited) },
        { label: "In progress / not present", value: String(aeoInProgress) },
      ],
      recommendation: aeoInProgress > 0 ? "Add structured, question-first content for the missing queries." : undefined,
    });
  }

  const order: Record<InsightKind, number> = { opportunity: 0, watch: 1, win: 2, info: 3 };
  insights.sort((a, b) => order[a.kind] - order[b.kind]);

  const evidenceText = insights
    .map((i) => `- [${i.kind}] ${i.title} :: ${i.evidence.map((e) => `${e.label}=${e.value}`).join(", ")}`)
    .join("\n");

  return { insights, hasData: insights.length > 0, evidenceText };
}
