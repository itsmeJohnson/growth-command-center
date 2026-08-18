import { prisma } from "@/lib/prisma";

export interface SeriesPoint {
  periodStart: Date;
  periodEnd: Date;
  value: number;
}

export interface MetricSeries {
  key: string;
  points: SeriesPoint[]; // chronological (oldest → newest)
  current: number | null;
  previous: number | null;
  baseline: number | null;
}

/** Fetch chronological metric series + current/previous/baseline for a set of metric keys. */
export async function getMetricSeries(clientId: string, keys: string[]): Promise<Record<string, MetricSeries>> {
  const [snapshots, baseline] = await Promise.all([
    prisma.metricSnapshot.findMany({
      where: { clientId, metricKey: { in: keys }, isAvailable: true, value: { not: null } },
      orderBy: { periodEnd: "asc" },
    }),
    prisma.baseline.findUnique({
      where: { clientId },
      include: { metrics: { where: { metricKey: { in: keys } } } },
    }),
  ]);

  const baselineByKey = new Map(
    (baseline?.metrics ?? []).map((m) => [m.metricKey, m.isAvailable ? m.value : null]),
  );

  const out: Record<string, MetricSeries> = {};
  for (const key of keys) {
    const points: SeriesPoint[] = snapshots
      .filter((s) => s.metricKey === key && s.value !== null)
      .map((s) => ({ periodStart: s.periodStart, periodEnd: s.periodEnd, value: s.value as number }));
    const current = points.length > 0 ? points[points.length - 1].value : null;
    const previous = points.length > 1 ? points[points.length - 2].value : null;
    out[key] = { key, points, current, previous, baseline: baselineByKey.get(key) ?? null };
  }
  return out;
}

/** Distinct snapshot periods for a client (newest first), for the metrics-management list. */
export async function getSnapshotPeriods(clientId: string) {
  const rows = await prisma.metricSnapshot.findMany({
    where: { clientId },
    select: { periodStart: true, periodEnd: true, source: true, metricKey: true, value: true },
    orderBy: { periodEnd: "desc" },
  });
  const map = new Map<string, { periodStart: Date; periodEnd: Date; source: string; count: number }>();
  for (const r of rows) {
    const k = `${r.periodStart.toISOString()}__${r.periodEnd.toISOString()}`;
    const existing = map.get(k);
    if (existing) existing.count += 1;
    else map.set(k, { periodStart: r.periodStart, periodEnd: r.periodEnd, source: r.source, count: 1 });
  }
  return Array.from(map.values());
}
