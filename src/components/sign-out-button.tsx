"use client";

import { doSignOut } from "@/lib/actions/session";
import { LogOut } from "lucide-react";

export function SignOutButton() {
  return (
    <form action={doSignOut}>
      <button
        type="submit"
        className="inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
      >
        <LogOut className="h-4 w-4" /> Sign out
      </button>
    </form>
  );
}
