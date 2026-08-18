"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can } from "@/lib/rbac";

const schema = z.object({
  clientId: z.string().min(1),
  name: z.string().min(2, "Name is required"),
  isPrimary: z.boolean().default(false),
});

export type ConversionState = { error?: string; ok?: boolean };

export async function addConversionAction(_prev: ConversionState, formData: FormData): Promise<ConversionState> {
  const parsed = schema.safeParse({
    clientId: formData.get("clientId"),
    name: formData.get("name"),
    isPrimary: formData.get("isPrimary") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const d = parsed.data;

  const access = await checkClientAccess(d.clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.editClientConfig(access.user.role)) return { error: "Only admins can configure conversions." };

  await prisma.conversionDefinition.create({ data: { clientId: d.clientId, name: d.name, isPrimary: d.isPrimary } });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId: d.clientId, action: "conversion.create", meta: { name: d.name } });
  revalidatePath(`/c/${d.clientId}/cro`);
  return { ok: true };
}

export async function toggleConversionAction(clientId: string, id: string, field: "isPrimary" | "isEnabled", value: boolean) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.editClientConfig(access.user.role)) return { error: "No permission." };
  await prisma.conversionDefinition.updateMany({ where: { id, clientId }, data: { [field]: value } });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "conversion.update", entityId: id, meta: { [field]: value } });
  revalidatePath(`/c/${clientId}/cro`);
  return { ok: true };
}

export async function deleteConversionAction(clientId: string, id: string) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.editClientConfig(access.user.role)) return { error: "No permission." };
  await prisma.conversionDefinition.deleteMany({ where: { id, clientId } });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "conversion.delete", entityId: id });
  revalidatePath(`/c/${clientId}/cro`);
  return { ok: true };
}
