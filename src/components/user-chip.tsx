import { initials } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/rbac";
import type { UserRole } from "@prisma/client";
import { SignOutButton } from "@/components/sign-out-button";

export function UserChip({ name, email, role }: { name: string; email: string; role: UserRole }) {
  return (
    <div className="flex items-center gap-3">
      <div className="text-right">
        <p className="text-sm font-medium leading-tight">{name}</p>
        <p className="text-xs text-muted-foreground">{ROLE_LABELS[role]}</p>
      </div>
      <div
        title={email}
        className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
      >
        {initials(name)}
      </div>
      <SignOutButton />
    </div>
  );
}
