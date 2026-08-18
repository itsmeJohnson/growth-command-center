"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can, ADDON_SERVICES } from "@/lib/rbac";
import type { ServiceType } from "@prisma/client";

/** Toggle a service on/off for a client. Disabling hides its module + excludes it from reports (spec §16). */
export async function toggleServiceAction(clientId: string, type: ServiceType, enable: boolean) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.editClientConfig(access.user.role)) return { error: "No permission." };

  await prisma.clientService.upsert({
    where: { clientId_type: { clientId, type } },
    create: { clientId, type, isEnabled: enable, isAddOn: ADDON_SERVICES.includes(type) },
    update: { isEnabled: enable },
  });

  await logActivity({
    organizationId: access.user.organizationId,
    userId: access.user.id,
    clientId,
    action: enable ? "service.enable" : "service.disable",
    entityType: "ClientService",
    meta: { type },
  });

  revalidatePath(`/admin/clients/${clientId}`);
  return { ok: true };
}
