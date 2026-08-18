import { prisma } from "@/lib/prisma";
import { getMetric } from "@/lib/metrics";
import { computeBuckets, type KeywordBuckets } from "@/lib/keywords";
import { pctChange } from "@/lib/utils";

const REPORT_METRIC_KEYS = [
  "organic_clicks",
  "search_impressions",
  "ctr",
  "avg_position",
  "organic_users",
  "keywords_top10",
  "organic_leads",
  "qualified_leads",
];

export interface ReportKpi {
  key: string;
  label: string;
  tracking: "auto" | "manual";
  baseline: number | null;
  previous: number | null;
  current: number | null;
  changePrevPct: number | null;
  changeBasePct: number | null;
}

export interface ReportSnapshot {
  generatedAt: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  kpis: ReportKpi[];
  keywords: KeywordBuckets;
  workCompleted: { title: string; body: string | null; date: string }[];
  executiveSummary: string;
}

/**
 * Build the full report payload from live data. Called when a report is FINALIZED, after which
 * the returned object is frozen into Report.snapshot and never recomputed (spec §37).
 */
export async function buildReportSnapshot(
  clientId: string,
  periodLabel: string,
  periodStart: Date,
  periodEnd: Date,
): Promise<ReportSnapshot> {
  const [snapshots, baseline, keywords, updates] = await Promise.all([
    prisma.metricSnapshot.findMany({
      where: { clientId, metricKey: { in: REPORT_METRIC_KEYS }, isAvailable: true, value: { not: null } },
      orderBy: { periodEnd: "asc" },
    }),
    prisma.baseline.findUnique({ where: { clientId }, include: { metrics: true } }),
    prisma.keyword.findMany({ where: { clientId } }),
    prisma.clientUpdate.findMany({
      where: { clientId, isClientVisible: true, createdAt: { gte: periodStart, lte: periodEnd } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const baselineByKey = new Map(
    (baseline?.metrics ?? []).map((m) => [m.metricKey, m.isAvailable ? m.value : null]),
  );

  const kpis: ReportKpi[] = REPORT_METRIC_KEYS.map((key) => {
    const def = getMetric(key)!;
    const forKey = snapshots.filter((s) => s.metricKey === key && s.value !== null);
    // current = snapshot inside the report period; previous = latest snapshot before the period.
    const inPeriod = forKey.filter((s) => s.periodStart >= periodStart && s.periodEnd <= periodEnd);
    const before = forKey.filter((s) => s.periodEnd < periodStart);
    const current = inPeriod.length > 0 ? (inPeriod[inPeriod.length - 1].value as number) : null;
    const previous = before.length > 0 ? (before[before.length - 1].value as number) : null;
    const baselineVal = baselineByKey.get(key) ?? null;
    return {
      key,
      label: def.label,
      tracking: def.tracking,
      baseline: baselineVal,
      previous,
      current,
      changePrevPct: pctChange(current, previous),
      changeBasePct: pctChange(current, baselineVal),
    };
  });

  const buckets = computeBuckets(keywords);

  // Executive summary — only from KPIs that actually have a comparison (spec §7).
  const movers = kpis.filter((k) => k.current !== null && k.previous !== null && k.changePrevPct !== null);
  let executiveSummary: string;
  if (movers.length === 0) {
    executiveSummary =
      "Not enough data yet to summarise change for this period. Once two comparable periods of data exist, this summary is generated automatically from the real numbers.";
  } else {
    const parts = movers.slice(0, 3).map((k) => {
      const dir = getMetric(k.key)!.direction;
      const improved = dir === "down_good" ? (k.changePrevPct ?? 0) < 0 : (k.changePrevPct ?? 0) > 0;
      const verb = improved ? "improved" : "declined";
      return `${k.label} ${verb} ${Math.abs(k.changePrevPct ?? 0).toFixed(0)}% versus the previous period`;
    });
    executiveSummary = `${parts.join("; ")}.`;
    if (buckets.quickWins > 0) {
      executiveSummary += ` ${buckets.quickWins} keyword${buckets.quickWins === 1 ? " is" : "s are"} in positions 11–20 — the closest opportunities to reach page one.`;
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    periodLabel,
    periodStart: periodStart.toISOString(),
    periodEnd: periodEnd.toISOString(),
    kpis,
    keywords: buckets,
    workCompleted: updates.map((u) => ({ title: u.title, body: u.body, date: u.createdAt.toISOString() })),
    executiveSummary,
  };
}
