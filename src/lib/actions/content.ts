"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can } from "@/lib/rbac";
import { BILLABLE_CONTENT_TYPES, billingPeriodKey } from "@/lib/workflow";
import { getContentUsage } from "@/lib/content";
import type { ContentStatus, ContentType } from "@prisma/client";

const TYPES = ["BLOG", "LANDING_PAGE", "COLLEGE_GUIDE", "COMPARISON", "FAQ", "CASE_STUDY", "SOCIAL_POST", "VIDEO", "YOUTUBE", "REEL", "GBP_POST"] as const;
const STATUSES = ["IDEA", "PLANNED", "BRIEF", "WRITING", "REVIEW", "CLIENT_APPROVAL", "APPROVED", "PUBLISHED", "UPDATING", "ARCHIVED"] as const;

const COMMITTED: ContentStatus[] = ["BRIEF", "WRITING", "REVIEW", "CLIENT_APPROVAL", "APPROVED", "PUBLISHED", "UPDATING"];

const schema = z.object({
  id: z.string().optional(),
  clientId: z.string().min(1),
  title: z.string().min(2, "Title is required"),
  type: z.enum(TYPES),
  status: z.enum(STATUSES).default("IDEA"),
  targetKeyword: z.string().optional(),
  searchIntent: z.string().optional(),
  targetUrl: z.string().optional(),
  author: z.string().optional(),
  dueDate: z.string().optional(),
  publishDate: z.string().optional(),
  wordCount: z.coerce.number().int().optional(),
  brief: z.string().optional(),
  cta: z.string().optional(),
  override: z.boolean().default(false),
});

export type ContentState = { error?: string; ok?: boolean };
const toDate = (s?: string) => (s && s.trim() ? new Date(s) : null);

export async function upsertContentAction(_prev: ContentState, formData: FormData): Promise<ContentState> {
  const parsed = schema.safeParse({
    id: formData.get("id") ?? undefined,
    clientId: formData.get("clientId"),
    title: formData.get("title"),
    type: formData.get("type"),
    status: (formData.get("status") as string) || "IDEA",
    targetKeyword: formData.get("targetKeyword") ?? undefined,
    searchIntent: formData.get("searchIntent") ?? undefined,
    targetUrl: formData.get("targetUrl") ?? undefined,
    author: formData.get("author") ?? undefined,
    dueDate: formData.get("dueDate") ?? undefined,
    publishDate: formData.get("publishDate") ?? undefined,
    wordCount: formData.get("wordCount") || undefined,
    brief: formData.get("brief") ?? undefined,
    cta: formData.get("cta") ?? undefined,
    override: formData.get("override") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const d = parsed.data;

  const access = await checkClientAccess(d.clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.createTasks(access.user.role)) return { error: "You do not have permission to manage content." };

  const due = toDate(d.dueDate);
  const publish = toDate(d.publishDate);
  const billingPeriod = billingPeriodKey(publish ?? due ?? new Date());

  const type = d.type as ContentType;
  const status = d.status as ContentStatus;
  const isBillable = BILLABLE_CONTENT_TYPES.includes(type) && COMMITTED.includes(status);

  // Package-limit enforcement (spec §18): block committing a new billable asset past the allowance
  // unless an admin explicitly overrides.
  if (isBillable) {
    const existing = d.id ? await prisma.contentItem.findFirst({ where: { id: d.id, clientId: d.clientId } }) : null;
    const wasCountedSamePeriod =
      existing && existing.billingPeriod === billingPeriod && BILLABLE_CONTENT_TYPES.includes(existing.type) && COMMITTED.includes(existing.status);
    if (!wasCountedSamePeriod) {
      const usage = await getContentUsage(d.clientId, billingPeriod);
      if (usage.limit > 0 && usage.used >= usage.limit && !d.override) {
        return { error: `Package limit reached for ${billingPeriod} (${usage.used}/${usage.limit} content assets). An admin can override to add more.` };
      }
    }
  }

  const data = {
    title: d.title,
    type,
    status,
    targetKeyword: d.targetKeyword || null,
    searchIntent: d.searchIntent || null,
    targetUrl: d.targetUrl || null,
    author: d.author || null,
    dueDate: due,
    publishDate: publish,
    wordCount: d.wordCount ?? null,
    brief: d.brief || null,
    cta: d.cta || null,
    billingPeriod,
  };

  if (d.id) {
    const existing = await prisma.contentItem.findFirst({ where: { id: d.id, clientId: d.clientId } });
    if (!existing) return { error: "Content not found." };
    await prisma.contentItem.update({ where: { id: d.id }, data });
  } else {
    await prisma.contentItem.create({ data: { ...data, clientId: d.clientId } });
  }

  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId: d.clientId, action: d.id ? "content.update" : "content.create", entityType: "ContentItem", meta: { title: d.title, status } });
  revalidatePath(`/c/${d.clientId}/content`);
  return { ok: true };
}

export async function setContentStatusAction(clientId: string, contentId: string, status: ContentStatus) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.createTasks(access.user.role)) return { error: "No permission." };
  await prisma.contentItem.updateMany({ where: { id: contentId, clientId }, data: { status } });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "content.status", entityId: contentId, meta: { status } });
  revalidatePath(`/c/${clientId}/content`);
  return { ok: true };
}

export async function deleteContentAction(clientId: string, contentId: string) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.createTasks(access.user.role)) return { error: "No permission." };
  await prisma.contentItem.deleteMany({ where: { id: contentId, clientId } });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "content.delete", entityId: contentId });
  revalidatePath(`/c/${clientId}/content`);
  return { ok: true };
}

/**
 * Client approval decision on a content item awaiting approval (spec §27).
 * decision: "approve" | "changes" | "reject"
 */
export async function decideContentApprovalAction(clientId: string, contentId: string, decision: "approve" | "changes" | "reject", comment?: string) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.approveContent(access.user.role)) return { error: "You do not have permission to approve content." };

  const item = await prisma.contentItem.findFirst({ where: { id: contentId, clientId } });
  if (!item) return { error: "Content not found." };
  if (item.status !== "CLIENT_APPROVAL") return { error: "This item is not awaiting approval." };

  const map = {
    approve: { status: "APPROVED" as ContentStatus, approvalStatus: "APPROVED" as const },
    changes: { status: "WRITING" as ContentStatus, approvalStatus: "CHANGES_REQUESTED" as const },
    reject: { status: "ARCHIVED" as ContentStatus, approvalStatus: "REJECTED" as const },
  }[decision];

  await prisma.contentItem.update({ where: { id: contentId }, data: map });
  // Record in the approvals audit trail.
  await prisma.approval.create({
    data: {
      clientId,
      subjectType: "content",
      subjectId: contentId,
      title: item.title,
      status: map.approvalStatus,
      decidedBy: access.user.id,
      decidedAt: new Date(),
      comment: comment || null,
    },
  });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: `content.${decision}`, entityType: "ContentItem", entityId: contentId });
  revalidatePath(`/c/${clientId}/content`);
  return { ok: true };
}
