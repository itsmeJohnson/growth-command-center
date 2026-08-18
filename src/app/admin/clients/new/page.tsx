import Link from "next/link";
import { redirect } from "next/navigation";
import { requireInternal } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { NewClientForm } from "@/components/new-client-form";
import { ArrowLeft } from "lucide-react";

export default async function NewClientPage() {
  const user = await requireInternal();
  if (!Can.createClient(user.role)) redirect("/admin");

  const packages = await prisma.package.findMany({
    where: { organizationId: user.organizationId, tier: { in: ["FOUNDATION", "GROWTH", "SCALE"] } },
    orderBy: { sortOrder: "asc" },
    select: { tier: true, name: true, priceInr: true, includedServices: true },
  });

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/admin" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to clients
      </Link>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">New client</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        This provisions the client, package, services, an immutable baseline shell, a 90-day roadmap, and a client-admin login.
      </p>
      <NewClientForm packages={packages} />
    </div>
  );
}
