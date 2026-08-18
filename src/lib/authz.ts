import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isInternal } from "@/lib/rbac";
import type { Client, UserRole } from "@prisma/client";

export interface SessionUser {
  id: string;
  name?: string | null;
  email?: string | null;
  role: UserRole;
  organizationId: string;
}

/** Require a logged-in user; redirect to /login otherwise. */
export async function requireUser(): Promise<SessionUser> {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return session.user as SessionUser;
}

/** Require an internal (staff) user. */
export async function requireInternal(): Promise<SessionUser> {
  const user = await requireUser();
  if (!isInternal(user.role)) redirect("/");
  return user;
}

/**
 * The set of client IDs a user may access, scoped to their organisation.
 * - SUPER_ADMIN sees every client in the org.
 * - Everyone else sees only clients they have an explicit membership for.
 */
export async function accessibleClientIds(user: SessionUser): Promise<string[]> {
  if (user.role === "SUPER_ADMIN") {
    const clients = await prisma.client.findMany({
      where: { organizationId: user.organizationId },
      select: { id: true },
    });
    return clients.map((c) => c.id);
  }
  const memberships = await prisma.clientUser.findMany({
    where: { userId: user.id, client: { organizationId: user.organizationId } },
    select: { clientId: true },
  });
  return memberships.map((m) => m.clientId);
}

export interface ClientAccess {
  user: SessionUser;
  client: Client;
  /** The role this user holds *for this client* (membership role, or their global role for super admin). */
  clientRole: UserRole;
  isReadOnly: boolean;
}

/**
 * Authorise access to a specific client and return the scoped context.
 * This is the single choke-point for tenant isolation — never query a client's
 * data without first passing its id through here.
 */
export async function requireClientAccess(clientId: string): Promise<ClientAccess> {
  const user = await requireUser();

  const client = await prisma.client.findFirst({
    where: { id: clientId, organizationId: user.organizationId },
  });
  if (!client) redirect("/"); // wrong org or nonexistent → treat as not found

  if (user.role === "SUPER_ADMIN") {
    return { user, client, clientRole: "SUPER_ADMIN", isReadOnly: false };
  }

  const membership = await prisma.clientUser.findUnique({
    where: { clientId_userId: { clientId, userId: user.id } },
  });
  if (!membership) redirect("/"); // no membership → no access

  return {
    user,
    client,
    clientRole: membership.role,
    isReadOnly: membership.role === "CLIENT_VIEWER",
  };
}

/** Non-redirecting variant for server actions — returns null instead of redirecting. */
export async function checkClientAccess(clientId: string): Promise<ClientAccess | null> {
  const session = await auth();
  if (!session?.user) return null;
  const user = session.user as SessionUser;

  const client = await prisma.client.findFirst({
    where: { id: clientId, organizationId: user.organizationId },
  });
  if (!client) return null;

  if (user.role === "SUPER_ADMIN") {
    return { user, client, clientRole: "SUPER_ADMIN", isReadOnly: false };
  }
  const membership = await prisma.clientUser.findUnique({
    where: { clientId_userId: { clientId, userId: user.id } },
  });
  if (!membership) return null;
  return {
    user,
    client,
    clientRole: membership.role,
    isReadOnly: membership.role === "CLIENT_VIEWER",
  };
}

/** Resolve where a user should land after login. */
export async function defaultLandingPath(user: SessionUser): Promise<string> {
  if (isInternal(user.role)) return "/admin";
  const ids = await accessibleClientIds(user);
  if (ids.length > 0) return `/c/${ids[0]}/dashboard`;
  return "/no-access";
}

/** Write an audit-log entry. Best effort — never throws into the caller. */
export async function logActivity(params: {
  organizationId: string;
  userId?: string;
  clientId?: string;
  action: string;
  entityType?: string;
  entityId?: string;
  meta?: Record<string, unknown>;
}) {
  try {
    await prisma.activityLog.create({
      data: {
        organizationId: params.organizationId,
        userId: params.userId,
        clientId: params.clientId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        meta: params.meta as object | undefined,
      },
    });
  } catch {
    /* swallow */
  }
}
