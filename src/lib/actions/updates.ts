"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can } from "@/lib/rbac";

const schema = z.object({
  clientId: z.string().min(1),
  title: z.string().min(2, "Title is required"),
  body: z.string().optional(),
  isClientVisible: z.boolean().default(true),
});

export type UpdateState = { error?: string; ok?: boolean };

/** Post a client-communication update to the activity feed (spec §26). */
export async function postUpdateAction(_prev: UpdateState, formData: FormData): Promise<UpdateState> {
  const parsed = schema.safeParse({
    clientId: formData.get("clientId"),
    title: formData.get("title"),
    body: formData.get("body") ?? undefined,
    isClientVisible: formData.get("isClientVisible") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const d = parsed.data;

  const access = await checkClientAccess(d.clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.createTasks(access.user.role)) return { error: "You do not have permission to post updates." };

  await prisma.clientUpdate.create({
    data: {
      clientId: d.clientId,
      title: d.title,
      body: d.body || null,
      isClientVisible: d.isClientVisible,
      createdBy: access.user.name ?? access.user.email ?? "team",
    },
  });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId: d.clientId, action: "update.post", entityType: "ClientUpdate" });
  revalidatePath(`/c/${d.clientId}/dashboard`);
  return { ok: true };
}
