import { requireInternal } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/card";
import { Badge, SectionHeading } from "@/components/ui/misc";
import { SERVICE_META } from "@/lib/rbac";
import { formatInr } from "@/lib/utils";
import { Check } from "lucide-react";

export default async function PackagesPage() {
  const user = await requireInternal();
  const packages = await prisma.package.findMany({
    where: { organizationId: user.organizationId },
    orderBy: { sortOrder: "asc" },
  });

  return (
    <div>
      <SectionHeading
        title="Packages & pricing"
        description="Package templates and monthly pricing. Only Super Admin can edit pricing; clients can never change it."
      />
      <div className="grid gap-5 md:grid-cols-3">
        {packages
          .filter((p) => p.tier !== "CUSTOM")
          .map((p) => (
            <Card key={p.id} className={`relative p-6 ${p.isRecommended ? "ring-2 ring-accent" : ""}`}>
              {p.isRecommended && (
                <span className="absolute -top-2.5 left-6 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                  Recommended
                </span>
              )}
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{p.name}</h3>
              <p className="mt-2 text-3xl font-bold">
                {formatInr(p.priceInr)}
                <span className="text-sm font-normal text-muted-foreground">/month</span>
              </p>
              {p.description && <p className="mt-2 text-sm text-muted-foreground">{p.description}</p>}

              <div className="mt-4 flex flex-wrap gap-1.5">
                {p.includedServices.map((s) => (
                  <Badge key={s} tone="muted">{SERVICE_META[s].short}</Badge>
                ))}
              </div>

              <ul className="mt-4 space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-success" /> {p.contentLimit} content assets / month
                </li>
                {p.videoLimit > 0 && (
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-success" /> {p.videoLimit} video assets / month
                  </li>
                )}
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-success" /> {f}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        ASO and Paid Advertising are add-ons, never auto-included. Ad spend is never counted as agency revenue.
        Professional video shoots, major website development, and third-party tools/placements are separately scoped.
      </p>
    </div>
  );
}
