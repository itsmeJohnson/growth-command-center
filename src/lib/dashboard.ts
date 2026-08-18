import { prisma } from "@/lib/prisma";
import { getMetric, type MetricDef } from "@/lib/metrics";

export interface KpiData {
  def: MetricDef;
  current: number | null;
  previous: number | null;
  baseline: number | null;
  /** true when no live value exists yet — drives the honest "awaiting integration" state. */
  awaiting: boolean;
}

/**
 * Assemble KPI values for a client from the immutable baseline + live metric snapshots.
 * When no live snapshot exists, `current` stays null and `awaiting` is true — the UI then
 * shows "Awaiting integration" rather than any fabricated number (spec §45).
 */
export async function getClientKpis(clientId: string, keys: string[]): Promise<KpiData[]> {
  const [baseline, snapshots] = await Promise.all([
    prisma.baseline.findUnique({
      where: { clientId },
      include: { metrics: { where: { metricKey: { in: keys } } } },
    }),
    prisma.metricSnapshot.findMany({
      where: { clientId, metricKey: { in: keys }, isAvailable: true },
      orderBy: { periodEnd: "desc" },
    }),
  ]);

  const baselineByKey = new Map(
    (baseline?.metrics ?? []).map((m) => [m.metricKey, m.isAvailable ? m.value : null]),
  );

  // Group snapshots per key (already sorted newest-first): [0] current, [1] previous.
  const byKey = new Map<string, number[]>();
  for (const s of snapshots) {
    if (s.value === null) continue;
    const arr = byKey.get(s.metricKey) ?? [];
    arr.push(s.value);
    byKey.set(s.metricKey, arr);
  }

  const result: (KpiData | null)[] = keys.map((key) => {
    const def = getMetric(key);
    if (!def) return null;
    const series = byKey.get(key) ?? [];
    const current: number | null = series.length > 0 ? series[0] : null;
    const previous: number | null = series.length > 1 ? series[1] : null;
    const baselineVal = baselineByKey.get(key) ?? null;
    return { def, current, previous, baseline: baselineVal, awaiting: current === null };
  });
  return result.filter((x): x is KpiData => x !== null);
}
