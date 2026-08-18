"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can } from "@/lib/rbac";
import type { KeywordCategory, TaskPriority } from "@prisma/client";

const CATEGORIES = ["COMMERCIAL", "TRANSACTIONAL", "INFORMATIONAL", "LOCAL", "BRAND", "COLLEGE_SPECIFIC", "COMPARISON", "QUESTION"] as const;
const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

const optionalNumber = (v: FormDataEntryValue | null): number | null => {
  if (v === null || String(v).trim() === "") return null;
  const n = Number(String(v));
  return Number.isFinite(n) ? n : null;
};

const schema = z.object({
  id: z.string().optional(),
  clientId: z.string().min(1),
  keyword: z.string().min(1, "Keyword is required"),
  intent: z.string().optional(),
  category: z.enum(CATEGORIES).optional(),
  targetUrl: z.string().optional(),
  priority: z.enum(PRIORITIES).default("MEDIUM"),
  status: z.string().optional(),
  notes: z.string().optional(),
});

export type KeywordState = { error?: string; ok?: boolean };

export async function upsertKeywordAction(_prev: KeywordState, formData: FormData): Promise<KeywordState> {
  const parsed = schema.safeParse({
    id: formData.get("id") ?? undefined,
    clientId: formData.get("clientId"),
    keyword: formData.get("keyword"),
    intent: formData.get("intent") ?? undefined,
    category: (formData.get("category") as string) || undefined,
    targetUrl: formData.get("targetUrl") ?? undefined,
    priority: (formData.get("priority") as string) || "MEDIUM",
    status: formData.get("status") ?? undefined,
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const d = parsed.data;

  const access = await checkClientAccess(d.clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.manageKeywords(access.user.role)) return { error: "You do not have permission to manage keywords." };

  const currentPosition = optionalNumber(formData.get("currentPosition"));
  const searchVolume = optionalNumber(formData.get("searchVolume"));
  const difficulty = optionalNumber(formData.get("difficulty"));
  const baselinePosition = optionalNumber(formData.get("baselinePosition"));

  if (d.id) {
    const existing = await prisma.keyword.findFirst({ where: { id: d.id, clientId: d.clientId } });
    if (!existing) return { error: "Keyword not found." };

    // Position change → shift previous, update best, record history.
    const positionChanged = currentPosition !== null && currentPosition !== existing.currentPosition;
    const newBest =
      currentPosition === null
        ? existing.bestPosition
        : existing.bestPosition === null
        ? currentPosition
        : Math.min(existing.bestPosition, currentPosition);

    await prisma.keyword.update({
      where: { id: d.id },
      data: {
        keyword: d.keyword,
        intent: d.intent || null,
        category: (d.category as KeywordCategory) ?? null,
        targetUrl: d.targetUrl || null,
        priority: d.priority as TaskPriority,
        status: d.status || null,
        notes: d.notes || null,
        searchVolume,
        difficulty,
        currentPosition: currentPosition ?? existing.currentPosition,
        previousPosition: positionChanged ? existing.currentPosition : existing.previousPosition,
        bestPosition: newBest,
        baselinePosition: existing.baselinePosition ?? baselinePosition,
        lastCheckedAt: currentPosition !== null ? new Date() : existing.lastCheckedAt,
      },
    });
    if (positionChanged) {
      await prisma.keywordHistory.create({ data: { keywordId: d.id, position: currentPosition, source: "MANUAL" } });
    }
  } else {
    const created = await prisma.keyword.create({
      data: {
        clientId: d.clientId,
        keyword: d.keyword,
        intent: d.intent || null,
        category: (d.category as KeywordCategory) ?? null,
        targetUrl: d.targetUrl || null,
        priority: d.priority as TaskPriority,
        status: d.status || "Tracking",
        notes: d.notes || null,
        searchVolume,
        difficulty,
        currentPosition,
        baselinePosition: baselinePosition ?? currentPosition,
        bestPosition: currentPosition,
        lastCheckedAt: currentPosition !== null ? new Date() : null,
      },
    });
    if (currentPosition !== null) {
      await prisma.keywordHistory.create({ data: { keywordId: created.id, position: currentPosition, source: "MANUAL" } });
    }
  }

  await logActivity({
    organizationId: access.user.organizationId,
    userId: access.user.id,
    clientId: d.clientId,
    action: d.id ? "keyword.update" : "keyword.create",
    entityType: "Keyword",
    meta: { keyword: d.keyword },
  });

  revalidatePath(`/c/${d.clientId}/keywords`);
  return { ok: true };
}

export async function deleteKeywordAction(clientId: string, keywordId: string) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.manageKeywords(access.user.role)) return { error: "No permission." };
  await prisma.keyword.deleteMany({ where: { id: keywordId, clientId } });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "keyword.delete" });
  revalidatePath(`/c/${clientId}/keywords`);
  return { ok: true };
}
