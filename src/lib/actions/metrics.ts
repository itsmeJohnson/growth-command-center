"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can } from "@/lib/rbac";
import { BASELINE_METRIC_KEYS } from "@/lib/metrics";
import type { DataSource } from "@prisma/client";

const SOURCES = ["MANUAL", "GOOGLE_SEARCH_CONSOLE", "GA4", "GOOGLE_BUSINESS_PROFILE", "CRM", "IMPORTED_CSV"] as const;

const snapshotSchema = z.object({
  clientId: z.string().min(1),
  periodLabel: z.string().min(1, "Period label required (e.g. 2026-07)"),
  periodStart: z.string().min(1),
  periodEnd: z.string().min(1),
  source: z.enum(SOURCES).default("MANUAL"),
});

export type MetricState = { error?: string; ok?: boolean };

/**
 * Record a set of metric values for one period (one MetricSnapshot row per metric).
 * Values left blank / marked unavailable are stored as isAvailable=false so the portal
 * shows "not connected" rather than a fabricated zero.
 */
export async function saveMonthlySnapshotAction(_prev: MetricState, formData: FormData): Promise<MetricState> {
  const parsed = snapshotSchema.safeParse({
    clientId: formData.get("clientId"),
    periodLabel: formData.get("periodLabel"),
    periodStart: formData.get("periodStart"),
    periodEnd: formData.get("periodEnd"),
    source: formData.get("source") ?? "MANUAL",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const { clientId, periodStart, periodEnd, source } = parsed.data;

  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.manageMetrics(access.user.role)) return { error: "You do not have permission to record metrics." };

  const start = new Date(periodStart);
  const end = new Date(periodEnd);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return { error: "Invalid dates." };
  if (end < start) return { error: "Period end must be after period start." };

  const ops = [];
  for (const key of BASELINE_METRIC_KEYS) {
    const raw = formData.get(`metric__${key}`);
    const hasValue = raw !== null && String(raw).trim() !== "";
    const num = hasValue ? Number(String(raw)) : null;
    const value = num !== null && Number.isFinite(num) ? num : null;
    // Idempotent per (client, metric, period): replace an existing snapshot for the same window.
    ops.push(
      prisma.metricSnapshot.deleteMany({ where: { clientId, metricKey: key, periodStart: start, periodEnd: end } }),
    );
    if (value !== null) {
      ops.push(
        prisma.metricSnapshot.create({
          data: { clientId, metricKey: key, value, periodStart: start, periodEnd: end, source: source as DataSource, isAvailable: true },
        }),
      );
    }
  }

  await prisma.$transaction(ops);

  await logActivity({
    organizationId: access.user.organizationId,
    userId: access.user.id,
    clientId,
    action: "metrics.import",
    entityType: "MetricSnapshot",
    meta: { period: `${periodStart}..${periodEnd}`, source },
  });

  revalidatePath(`/admin/clients/${clientId}/metrics`);
  revalidatePath(`/c/${clientId}/dashboard`);
  revalidatePath(`/c/${clientId}/seo`);
  return { ok: true };
}

export async function deleteSnapshotPeriodAction(clientId: string, periodStartIso: string, periodEndIso: string) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.manageMetrics(access.user.role)) return { error: "No permission." };

  await prisma.metricSnapshot.deleteMany({
    where: { clientId, periodStart: new Date(periodStartIso), periodEnd: new Date(periodEndIso) },
  });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "metrics.delete" });
  revalidatePath(`/admin/clients/${clientId}/metrics`);
  revalidatePath(`/c/${clientId}/seo`);
  return { ok: true };
}
