"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can } from "@/lib/rbac";

const saveSchema = z.object({
  clientId: z.string().min(1),
  baselineDate: z.string().optional(),
  notes: z.string().optional(),
});

export type BaselineState = { error?: string; ok?: boolean };

/** Save baseline metric values + meta. Refuses once the baseline is locked (immutable). */
export async function saveBaselineAction(_prev: BaselineState, formData: FormData): Promise<BaselineState> {
  const parsed = saveSchema.safeParse({
    clientId: formData.get("clientId"),
    baselineDate: formData.get("baselineDate") ?? undefined,
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) return { error: "Invalid input." };
  const { clientId, baselineDate, notes } = parsed.data;

  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.editBaseline(access.user.role)) return { error: "You do not have permission to edit the baseline." };

  const baseline = await prisma.baseline.findUnique({
    where: { clientId },
    include: { metrics: true },
  });
  if (!baseline) return { error: "No baseline exists for this client." };
  if (baseline.isLocked) return { error: "This baseline is locked and can no longer be changed." };

  // Update metric values from fields named metric__<key> and avail__<key>.
  const updates = baseline.metrics.map((m) => {
    const raw = formData.get(`metric__${m.metricKey}`);
    const available = formData.get(`avail__${m.metricKey}`) === "on";
    const source = String(formData.get(`source__${m.metricKey}`) ?? m.source);
    let value: number | null = null;
    if (available && raw !== null && String(raw).trim() !== "") {
      const num = Number(String(raw));
      value = Number.isFinite(num) ? num : null;
    }
    return prisma.baselineMetric.update({
      where: { id: m.id },
      data: {
        value: available ? value : null,
        isAvailable: available,
        source: source as never,
      },
    });
  });

  await prisma.$transaction([
    ...updates,
    prisma.baseline.update({
      where: { clientId },
      data: {
        notes: notes ?? baseline.notes,
        baselineDate: baselineDate ? new Date(baselineDate) : baseline.baselineDate,
      },
    }),
  ]);

  await logActivity({
    organizationId: access.user.organizationId,
    userId: access.user.id,
    clientId,
    action: "baseline.update",
    entityType: "Baseline",
    entityId: baseline.id,
  });

  revalidatePath(`/admin/clients/${clientId}/baseline`);
  revalidatePath(`/c/${clientId}/dashboard`);
  return { ok: true };
}

/** Lock the baseline permanently — makes the Day-0 record immutable (spec §9). */
export async function lockBaselineAction(clientId: string): Promise<BaselineState> {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.editBaseline(access.user.role)) return { error: "You do not have permission to lock the baseline." };

  const baseline = await prisma.baseline.findUnique({ where: { clientId } });
  if (!baseline) return { error: "No baseline exists." };
  if (baseline.isLocked) return { ok: true };

  await prisma.baseline.update({ where: { clientId }, data: { isLocked: true } });
  await prisma.client.update({ where: { id: clientId }, data: { status: "ACTIVE" } });

  await logActivity({
    organizationId: access.user.organizationId,
    userId: access.user.id,
    clientId,
    action: "baseline.lock",
    entityType: "Baseline",
    entityId: baseline.id,
  });

  revalidatePath(`/admin/clients/${clientId}/baseline`);
  revalidatePath(`/c/${clientId}/dashboard`);
  return { ok: true };
}
