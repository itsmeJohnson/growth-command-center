"use server";

import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { logActivity } from "@/lib/authz";
import { auth } from "@/auth";
import type { SessionUser } from "@/lib/authz";

export async function doSignOut() {
  const session = await auth();
  if (session?.user) {
    const u = session.user as SessionUser;
    await logActivity({ organizationId: u.organizationId, userId: u.id, action: "auth.logout" });
  }
  await signOut({ redirect: false });
  redirect("/login");
}
