"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can } from "@/lib/rbac";
import { buildReportSnapshot } from "@/lib/reports";

const createSchema = z.object({
  clientId: z.string().min(1),
  periodLabel: z.string().min(1, "Period label required (e.g. August 2026)"),
  periodStart: z.string().min(1),
  periodEnd: z.string().min(1),
});

export type ReportState = { error?: string; ok?: boolean };

export async function createReportAction(_prev: ReportState, formData: FormData): Promise<ReportState> {
  const parsed = createSchema.safeParse({
    clientId: formData.get("clientId"),
    periodLabel: formData.get("periodLabel"),
    periodStart: formData.get("periodStart"),
    periodEnd: formData.get("periodEnd"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const { clientId, periodLabel, periodStart, periodEnd } = parsed.data;

  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.manageReports(access.user.role)) return { error: "You do not have permission to create reports." };

  const start = new Date(periodStart);
  const end = new Date(periodEnd);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start)
    return { error: "Invalid period dates." };

  const report = await prisma.report.create({
    data: { clientId, title: `Growth Report — ${periodLabel}`, periodLabel, periodStart: start, periodEnd: end, status: "DRAFT" },
  });
  await logActivity({
    organizationId: access.user.organizationId,
    userId: access.user.id,
    clientId,
    action: "report.create",
    entityType: "Report",
    entityId: report.id,
  });
  revalidatePath(`/c/${clientId}/reports`);
  redirect(`/c/${clientId}/reports/${report.id}`);
}

/** Finalize a report: freeze a snapshot of the current numbers. Immutable afterwards (spec §37). */
export async function finalizeReportAction(clientId: string, reportId: string): Promise<ReportState> {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.manageReports(access.user.role)) return { error: "No permission." };

  const report = await prisma.report.findFirst({ where: { id: reportId, clientId } });
  if (!report) return { error: "Report not found." };
  if (report.status === "FINALIZED") return { ok: true };

  const snapshot = await buildReportSnapshot(clientId, report.periodLabel, report.periodStart, report.periodEnd);
  await prisma.report.update({
    where: { id: reportId },
    data: { status: "FINALIZED", finalizedAt: new Date(), snapshot: snapshot as object },
  });
  await logActivity({
    organizationId: access.user.organizationId,
    userId: access.user.id,
    clientId,
    action: "report.finalize",
    entityType: "Report",
    entityId: reportId,
  });
  revalidatePath(`/c/${clientId}/reports/${reportId}`);
  revalidatePath(`/c/${clientId}/reports`);
  return { ok: true };
}

export async function deleteReportAction(clientId: string, reportId: string): Promise<ReportState> {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.manageReports(access.user.role)) return { error: "No permission." };

  const report = await prisma.report.findFirst({ where: { id: reportId, clientId } });
  if (!report) return { error: "Report not found." };
  // Finalized reports are a permanent record — never deletable (spec §37).
  if (report.status === "FINALIZED") return { error: "Finalized reports are immutable and cannot be deleted." };

  await prisma.report.delete({ where: { id: reportId } });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "report.delete", entityId: reportId });
  revalidatePath(`/c/${clientId}/reports`);
  return { ok: true };
}
