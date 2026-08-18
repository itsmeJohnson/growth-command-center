"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can } from "@/lib/rbac";
import type { LeadStatus, LeadSource } from "@prisma/client";

const STATUS = ["NEW", "CONTACTED", "QUALIFIED", "COUNSELLING_SCHEDULED", "COUNSELLING_COMPLETED", "CONVERTED", "LOST", "INVALID"] as const;
const SOURCE = ["ORGANIC_SEARCH", "GOOGLE_MAPS", "INSTAGRAM", "FACEBOOK", "YOUTUBE", "REFERRAL", "DIRECT", "PAID_SEARCH", "PAID_SOCIAL", "OTHER"] as const;

const schema = z.object({
  id: z.string().optional(),
  clientId: z.string().min(1),
  name: z.string().min(2, "Name is required"),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  course: z.string().optional(),
  source: z.enum(SOURCE).default("OTHER"),
  campaign: z.string().optional(),
  landingPage: z.string().optional(),
  status: z.enum(STATUS).default("NEW"),
  quality: z.string().optional(),
  assignedCounsellor: z.string().optional(),
  notes: z.string().optional(),
});

export type LeadState = { error?: string; ok?: boolean };

export async function upsertLeadAction(_prev: LeadState, formData: FormData): Promise<LeadState> {
  const parsed = schema.safeParse({
    id: formData.get("id") ?? undefined,
    clientId: formData.get("clientId"),
    name: formData.get("name"),
    phone: formData.get("phone") ?? undefined,
    email: formData.get("email") ?? "",
    course: formData.get("course") ?? undefined,
    source: (formData.get("source") as string) || "OTHER",
    campaign: formData.get("campaign") ?? undefined,
    landingPage: formData.get("landingPage") ?? undefined,
    status: (formData.get("status") as string) || "NEW",
    quality: (formData.get("quality") as string) || undefined,
    assignedCounsellor: formData.get("assignedCounsellor") ?? undefined,
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const d = parsed.data;

  const access = await checkClientAccess(d.clientId);
  if (!access) return { error: "Not authorised." };
  if (access.isReadOnly) return { error: "You do not have permission to manage leads." };

  const data = {
    name: d.name,
    phone: d.phone || null,
    email: d.email || null,
    course: d.course || null,
    source: d.source as LeadSource,
    campaign: d.campaign || null,
    landingPage: d.landingPage || null,
    status: d.status as LeadStatus,
    quality: d.quality || null,
    assignedCounsellor: d.assignedCounsellor || null,
    notes: d.notes || null,
  };

  if (d.id) {
    const existing = await prisma.lead.findFirst({ where: { id: d.id, clientId: d.clientId } });
    if (!existing) return { error: "Lead not found." };
    await prisma.lead.update({ where: { id: d.id }, data });
    if (existing.status !== d.status) {
      await prisma.leadEvent.create({ data: { leadId: d.id, type: "status_change", detail: `${existing.status} → ${d.status}` } });
    }
  } else {
    const lead = await prisma.lead.create({ data: { ...data, clientId: d.clientId } });
    await prisma.leadEvent.create({ data: { leadId: lead.id, type: "created", detail: `Captured from ${d.source}` } });
  }

  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId: d.clientId, action: d.id ? "lead.update" : "lead.create", entityType: "Lead", meta: { status: d.status, source: d.source } });
  revalidatePath(`/c/${d.clientId}/leads`);
  return { ok: true };
}

export async function setLeadStatusAction(clientId: string, leadId: string, status: LeadStatus) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (access.isReadOnly) return { error: "No permission." };
  const existing = await prisma.lead.findFirst({ where: { id: leadId, clientId } });
  if (!existing) return { error: "Lead not found." };
  await prisma.lead.update({ where: { id: leadId }, data: { status } });
  if (existing.status !== status) {
    await prisma.leadEvent.create({ data: { leadId, type: "status_change", detail: `${existing.status} → ${status}` } });
  }
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "lead.status", entityId: leadId, meta: { status } });
  revalidatePath(`/c/${clientId}/leads`);
  return { ok: true };
}

export async function deleteLeadAction(clientId: string, leadId: string) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.editClientConfig(access.user.role)) return { error: "No permission." };
  await prisma.lead.deleteMany({ where: { id: leadId, clientId } });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "lead.delete", entityId: leadId });
  revalidatePath(`/c/${clientId}/leads`);
  return { ok: true };
}
