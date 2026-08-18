import Link from "next/link";
import { requireInternal } from "@/lib/authz";
import { UserChip } from "@/components/user-chip";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireInternal();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-border bg-card/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-6">
            <Link href="/admin" className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
                G
              </span>
              <span className="text-sm font-semibold">Growth Portal</span>
              <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Internal
              </span>
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              <Link href="/admin" className="rounded-md px-3 py-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground">
                Clients
              </Link>
              <Link href="/admin/packages" className="rounded-md px-3 py-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground">
                Packages
              </Link>
              <Link href="/admin/audit" className="rounded-md px-3 py-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground">
                Audit Log
              </Link>
            </nav>
          </div>
          <UserChip name={user.name ?? "User"} email={user.email ?? ""} role={user.role} />
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-8">{children}</main>
    </div>
  );
}
