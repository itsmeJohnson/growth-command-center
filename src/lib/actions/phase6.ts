"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can } from "@/lib/rbac";
import type { AeoEngine, AeoStatus, ReputationType, Sentiment, SocialPlatform, TaskPriority } from "@prisma/client";

export type Phase6State = { error?: string; ok?: boolean };

async function manageGuard(clientId: string) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." as const };
  // Internal staff manage these workstreams (spec §4 specialist/account manager).
  if (!Can.createTasks(access.user.role)) return { error: "You do not have permission to manage this." as const };
  return { access };
}

const optInt = (v: FormDataEntryValue | null): number | null => {
  if (v === null || String(v).trim() === "") return null;
  const n = Number(String(v));
  return Number.isFinite(n) ? Math.round(n) : null;
};

// ─────────────── AEO / GEO ───────────────
const aeoSchema = z.object({
  id: z.string().optional(),
  clientId: z.string().min(1),
  query: z.string().min(2, "Question/query is required"),
  engine: z.string(),
  targetUrl: z.string().optional(),
  status: z.string(),
  priority: z.string().default("MEDIUM"),
  notes: z.string().optional(),
});

export async function upsertAeoTargetAction(_prev: Phase6State, formData: FormData): Promise<Phase6State> {
  const parsed = aeoSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const d = parsed.data;
  const g = await manageGuard(d.clientId);
  if ("error" in g) return { error: g.error };

  const data = {
    query: d.query,
    engine: d.engine as AeoEngine,
    targetUrl: d.targetUrl || null,
    status: d.status as AeoStatus,
    priority: d.priority as TaskPriority,
    notes: d.notes || null,
    lastCheckedAt: new Date(),
  };
  if (d.id) {
    const existing = await prisma.aeoTarget.findFirst({ where: { id: d.id, clientId: d.clientId } });
    if (!existing) return { error: "Not found." };
    await prisma.aeoTarget.update({ where: { id: d.id }, data });
  } else {
    await prisma.aeoTarget.create({ data: { ...data, clientId: d.clientId } });
  }
  await logActivity({ organizationId: g.access.user.organizationId, userId: g.access.user.id, clientId: d.clientId, action: d.id ? "aeo.update" : "aeo.create", entityType: "AeoTarget" });
  revalidatePath(`/c/${d.clientId}/aeo`);
  return { ok: true };
}

export async function deleteAeoTargetAction(clientId: string, id: string) {
  const g = await manageGuard(clientId);
  if ("error" in g) return { error: g.error };
  await prisma.aeoTarget.deleteMany({ where: { id, clientId } });
  revalidatePath(`/c/${clientId}/aeo`);
  return { ok: true };
}

// ─────────────── SERM ───────────────
const repSchema = z.object({
  id: z.string().optional(),
  clientId: z.string().min(1),
  title: z.string().min(2, "Title is required"),
  brandQuery: z.string().optional(),
  url: z.string().optional(),
  type: z.string(),
  sentiment: z.string(),
  notes: z.string().optional(),
});

export async function upsertReputationAction(_prev: Phase6State, formData: FormData): Promise<Phase6State> {
  const parsed = repSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const d = parsed.data;
  const g = await manageGuard(d.clientId);
  if ("error" in g) return { error: g.error };

  const data = {
    title: d.title,
    brandQuery: d.brandQuery || null,
    url: d.url || null,
    type: d.type as ReputationType,
    sentiment: d.sentiment as Sentiment,
    position: optInt(formData.get("position")),
    notes: d.notes || null,
  };
  if (d.id) {
    const existing = await prisma.reputationItem.findFirst({ where: { id: d.id, clientId: d.clientId } });
    if (!existing) return { error: "Not found." };
    await prisma.reputationItem.update({ where: { id: d.id }, data });
  } else {
    await prisma.reputationItem.create({ data: { ...data, clientId: d.clientId } });
  }
  await logActivity({ organizationId: g.access.user.organizationId, userId: g.access.user.id, clientId: d.clientId, action: d.id ? "serm.update" : "serm.create", entityType: "ReputationItem" });
  revalidatePath(`/c/${d.clientId}/serm`);
  return { ok: true };
}

export async function deleteReputationAction(clientId: string, id: string) {
  const g = await manageGuard(clientId);
  if ("error" in g) return { error: g.error };
  await prisma.reputationItem.deleteMany({ where: { id, clientId } });
  revalidatePath(`/c/${clientId}/serm`);
  return { ok: true };
}

// ─────────────── SMO ───────────────
const socialSchema = z.object({
  id: z.string().optional(),
  clientId: z.string().min(1),
  platform: z.string(),
  handle: z.string().min(1, "Handle is required"),
  url: z.string().optional(),
  followersAsOf: z.string().optional(),
  notes: z.string().optional(),
});

export async function upsertSocialProfileAction(_prev: Phase6State, formData: FormData): Promise<Phase6State> {
  const parsed = socialSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const d = parsed.data;
  const g = await manageGuard(d.clientId);
  if ("error" in g) return { error: g.error };

  const data = {
    platform: d.platform as SocialPlatform,
    handle: d.handle,
    url: d.url || null,
    followers: optInt(formData.get("followers")),
    followersAsOf: d.followersAsOf ? new Date(d.followersAsOf) : new Date(),
    notes: d.notes || null,
  };
  if (d.id) {
    const existing = await prisma.socialProfile.findFirst({ where: { id: d.id, clientId: d.clientId } });
    if (!existing) return { error: "Not found." };
    await prisma.socialProfile.update({ where: { id: d.id }, data });
  } else {
    await prisma.socialProfile.create({ data: { ...data, clientId: d.clientId } });
  }
  await logActivity({ organizationId: g.access.user.organizationId, userId: g.access.user.id, clientId: d.clientId, action: d.id ? "smo.update" : "smo.create", entityType: "SocialProfile" });
  revalidatePath(`/c/${d.clientId}/social`);
  return { ok: true };
}

export async function deleteSocialProfileAction(clientId: string, id: string) {
  const g = await manageGuard(clientId);
  if ("error" in g) return { error: g.error };
  await prisma.socialProfile.deleteMany({ where: { id, clientId } });
  revalidatePath(`/c/${clientId}/social`);
  return { ok: true };
}
