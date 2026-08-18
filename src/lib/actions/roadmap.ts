"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can } from "@/lib/rbac";
import type { ProjectStatus } from "@prisma/client";

const STATUS = ["PLANNED", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"] as const;

const itemSchema = z.object({
  id: z.string().optional(),
  clientId: z.string().min(1),
  roadmapId: z.string().optional(),
  monthIndex: z.coerce.number().int().min(1).max(48),
  title: z.string().min(2, "Title is required"),
  objective: z.string().optional(),
  deliverables: z.string().optional(),
  status: z.enum(STATUS).default("PLANNED"),
  completionPct: z.coerce.number().int().min(0).max(100).default(0),
  expectedOutcome: z.string().optional(),
  actualOutcome: z.string().optional(),
  notes: z.string().optional(),
});

export type RoadmapState = { error?: string; ok?: boolean };

const splitList = (s?: string) =>
  (s ?? "").split(/[\n,]/).map((x) => x.trim()).filter(Boolean);

export async function upsertRoadmapItemAction(_prev: RoadmapState, formData: FormData): Promise<RoadmapState> {
  const parsed = itemSchema.safeParse({
    id: formData.get("id") ?? undefined,
    clientId: formData.get("clientId"),
    roadmapId: formData.get("roadmapId") ?? undefined,
    monthIndex: formData.get("monthIndex"),
    title: formData.get("title"),
    objective: formData.get("objective") ?? undefined,
    deliverables: formData.get("deliverables") ?? undefined,
    status: (formData.get("status") as string) || "PLANNED",
    completionPct: formData.get("completionPct") ?? 0,
    expectedOutcome: formData.get("expectedOutcome") ?? undefined,
    actualOutcome: formData.get("actualOutcome") ?? undefined,
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const d = parsed.data;

  const access = await checkClientAccess(d.clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.editClientConfig(access.user.role)) return { error: "You do not have permission to edit the roadmap." };

  // Ensure a roadmap exists for the client.
  let roadmapId = d.roadmapId;
  if (!roadmapId) {
    const existing = await prisma.roadmap.findFirst({ where: { clientId: d.clientId } });
    roadmapId = existing?.id ?? (await prisma.roadmap.create({ data: { clientId: d.clientId, title: "Roadmap" } })).id;
  } else {
    const rm = await prisma.roadmap.findFirst({ where: { id: roadmapId, clientId: d.clientId } });
    if (!rm) return { error: "Roadmap not found." };
  }

  const data = {
    monthIndex: d.monthIndex,
    title: d.title,
    objective: d.objective || null,
    deliverables: splitList(d.deliverables),
    status: d.status as ProjectStatus,
    completionPct: d.completionPct,
    expectedOutcome: d.expectedOutcome || null,
    actualOutcome: d.actualOutcome || null,
    notes: d.notes || null,
  };

  if (d.id) {
    const item = await prisma.roadmapItem.findFirst({ where: { id: d.id, roadmap: { clientId: d.clientId } } });
    if (!item) return { error: "Milestone not found." };
    await prisma.roadmapItem.update({ where: { id: d.id }, data });
  } else {
    await prisma.roadmapItem.create({ data: { ...data, roadmapId } });
  }

  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId: d.clientId, action: d.id ? "roadmap.update" : "roadmap.create", entityType: "RoadmapItem" });
  revalidatePath(`/c/${d.clientId}/roadmap`);
  return { ok: true };
}

export async function deleteRoadmapItemAction(clientId: string, itemId: string) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.editClientConfig(access.user.role)) return { error: "No permission." };
  await prisma.roadmapItem.deleteMany({ where: { id: itemId, roadmap: { clientId } } });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "roadmap.delete", entityId: itemId });
  revalidatePath(`/c/${clientId}/roadmap`);
  return { ok: true };
}
