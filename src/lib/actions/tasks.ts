"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can } from "@/lib/rbac";
import type { TaskStatus, TaskPriority, ServiceType } from "@prisma/client";

const TASK_STATUS = ["BACKLOG", "PLANNED", "IN_PROGRESS", "WAITING_FOR_CLIENT", "REVIEW", "COMPLETED", "BLOCKED", "CANCELLED"] as const;
const PRIORITY = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

const upsertSchema = z.object({
  id: z.string().optional(),
  clientId: z.string().min(1),
  name: z.string().min(2, "Task name is required"),
  description: z.string().optional(),
  service: z.string().optional(),
  status: z.enum(TASK_STATUS).default("BACKLOG"),
  priority: z.enum(PRIORITY).default("MEDIUM"),
  assigneeId: z.string().optional(),
  startDate: z.string().optional(),
  dueDate: z.string().optional(),
  isClientVisible: z.boolean().default(true),
  // proof of work (spec §39)
  beforeUrl: z.string().optional(),
  afterUrl: z.string().optional(),
  evidenceUrl: z.string().optional(),
  result: z.string().optional(),
  notes: z.string().optional(),
});

export type TaskState = { error?: string; ok?: boolean };

const toDate = (s?: string) => (s && s.trim() ? new Date(s) : null);

export async function upsertTaskAction(_prev: TaskState, formData: FormData): Promise<TaskState> {
  const parsed = upsertSchema.safeParse({
    id: formData.get("id") ?? undefined,
    clientId: formData.get("clientId"),
    name: formData.get("name"),
    description: formData.get("description") ?? undefined,
    service: (formData.get("service") as string) || undefined,
    status: (formData.get("status") as string) || "BACKLOG",
    priority: (formData.get("priority") as string) || "MEDIUM",
    assigneeId: (formData.get("assigneeId") as string) || undefined,
    startDate: formData.get("startDate") ?? undefined,
    dueDate: formData.get("dueDate") ?? undefined,
    isClientVisible: formData.get("isClientVisible") === "on",
    beforeUrl: formData.get("beforeUrl") ?? undefined,
    afterUrl: formData.get("afterUrl") ?? undefined,
    evidenceUrl: formData.get("evidenceUrl") ?? undefined,
    result: formData.get("result") ?? undefined,
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const d = parsed.data;

  const access = await checkClientAccess(d.clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.createTasks(access.user.role)) return { error: "You do not have permission to manage tasks." };

  // Validate assignee belongs to the same organisation.
  let assigneeId: string | null = null;
  if (d.assigneeId) {
    const u = await prisma.user.findFirst({ where: { id: d.assigneeId, organizationId: access.user.organizationId } });
    assigneeId = u?.id ?? null;
  }

  const completedAt = d.status === "COMPLETED" ? new Date() : null;

  const data = {
    name: d.name,
    description: d.description || null,
    service: (d.service as ServiceType) || null,
    status: d.status as TaskStatus,
    priority: d.priority as TaskPriority,
    assigneeId,
    startDate: toDate(d.startDate),
    dueDate: toDate(d.dueDate),
    isClientVisible: d.isClientVisible,
    beforeUrl: d.beforeUrl || null,
    afterUrl: d.afterUrl || null,
    evidenceUrl: d.evidenceUrl || null,
    result: d.result || null,
    notes: d.notes || null,
  };

  if (d.id) {
    const existing = await prisma.task.findFirst({ where: { id: d.id, clientId: d.clientId } });
    if (!existing) return { error: "Task not found." };
    await prisma.task.update({
      where: { id: d.id },
      data: { ...data, completedAt: d.status === "COMPLETED" ? existing.completedAt ?? new Date() : null },
    });
  } else {
    await prisma.task.create({ data: { ...data, clientId: d.clientId, completedAt } });
  }

  await logActivity({
    organizationId: access.user.organizationId,
    userId: access.user.id,
    clientId: d.clientId,
    action: d.id ? "task.update" : "task.create",
    entityType: "Task",
    meta: { name: d.name, status: d.status },
  });
  revalidatePath(`/c/${d.clientId}/tasks`);
  return { ok: true };
}

/** Quick status change from the board. */
export async function setTaskStatusAction(clientId: string, taskId: string, status: TaskStatus) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.createTasks(access.user.role)) return { error: "No permission." };
  const existing = await prisma.task.findFirst({ where: { id: taskId, clientId } });
  if (!existing) return { error: "Task not found." };
  await prisma.task.update({
    where: { id: taskId },
    data: { status, completedAt: status === "COMPLETED" ? existing.completedAt ?? new Date() : null },
  });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "task.status", entityId: taskId, meta: { status } });
  revalidatePath(`/c/${clientId}/tasks`);
  return { ok: true };
}

export async function deleteTaskAction(clientId: string, taskId: string) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.createTasks(access.user.role)) return { error: "No permission." };
  await prisma.task.deleteMany({ where: { id: taskId, clientId } });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "task.delete", entityId: taskId });
  revalidatePath(`/c/${clientId}/tasks`);
  return { ok: true };
}

/** Add a comment to a task. Clients (except viewers) may comment; internal can mark internal-only. */
export async function addTaskCommentAction(_prev: TaskState, formData: FormData): Promise<TaskState> {
  const clientId = String(formData.get("clientId") ?? "");
  const taskId = String(formData.get("taskId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const isInternal = formData.get("isInternal") === "on";
  if (!body) return { error: "Comment cannot be empty." };

  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (access.isReadOnly) return { error: "Read-only users cannot comment." };

  const task = await prisma.task.findFirst({ where: { id: taskId, clientId } });
  if (!task) return { error: "Task not found." };

  await prisma.comment.create({
    data: {
      clientId,
      taskId,
      authorId: access.user.id,
      body,
      // only internal staff can post internal-only comments; client comments are always visible
      isInternal: isInternal && Can.createTasks(access.user.role),
    },
  });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "task.comment", entityId: taskId });
  revalidatePath(`/c/${clientId}/tasks/${taskId}`);
  return { ok: true };
}
