import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { computeLeadStats } from "@/lib/leads";
import { ConversionManager, type ConversionDTO } from "@/components/conversion-manager";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { TrendingUp } from "lucide-react";

export default async function CroPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client } = await requireClientAccess(clientId);
  const canManage = Can.editClientConfig(user.role);

  const [leads, conversions] = await Promise.all([
    prisma.lead.findMany({ where: { clientId }, select: { status: true, source: true } }),
    prisma.conversionDefinition.findMany({ where: { clientId }, orderBy: [{ isPrimary: "desc" }, { name: "asc" }] }),
  ]);
  const stats = computeLeadStats(leads);

  // Enquiry → outcome funnel derived from real lead statuses (never fabricated).
  const counselling = leads.filter((l) => ["COUNSELLING_SCHEDULED", "COUNSELLING_COMPLETED", "CONVERTED"].includes(l.status)).length;
  const funnel = [
    { label: "Enquiries", desc: "Valid leads captured", value: stats.valid },
    { label: "Qualified", desc: "A genuine fit", value: stats.qualified },
    { label: "Counselling", desc: "Reached counselling", value: counselling },
    { label: "Converted", desc: "Admission / outcome", value: stats.converted },
  ];
  const max = Math.max(1, ...funnel.map((f) => f.value));

  const convDtos: ConversionDTO[] = conversions.map((c) => ({ id: c.id, name: c.name, isPrimary: c.isPrimary, isEnabled: c.isEnabled }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><TrendingUp className="h-5 w-5 text-accent" /> Conversion (CRO)</h1>
        <p className="text-sm text-muted-foreground">Turning more of {client.name}&rsquo;s enquiries into qualified leads and outcomes.</p>
      </div>

      <Card className="p-5">
        <h3 className="mb-1 text-sm font-semibold">Enquiry → outcome</h3>
        <p className="mb-4 text-xs text-muted-foreground">Built from your real lead pipeline. Rates shown relative to the previous stage.</p>
        {stats.total === 0 ? (
          <EmptyState title="No lead data yet" description="Add leads in the Leads module to see the conversion funnel." />
        ) : (
          <div className="space-y-2">
            {funnel.map((f, i) => {
              const width = Math.max(8, (f.value / max) * 100);
              const prev = i > 0 ? funnel[i - 1].value : null;
              const rate = prev && prev > 0 ? Math.round((f.value / prev) * 100) : null;
              return (
                <div key={f.label} className="flex items-center gap-3">
                  <div className="flex items-center rounded-md bg-accent/10 px-3 py-2.5" style={{ width: `${width}%`, minWidth: "200px" }}>
                    <div className="flex-1">
                      <p className="text-sm font-medium">{f.label}</p>
                      <p className="text-[11px] text-muted-foreground">{f.desc}</p>
                    </div>
                    <p className="text-sm font-bold tabular-nums">{f.value}</p>
                  </div>
                  {rate !== null && <span className="text-xs text-muted-foreground">{rate}% of previous</span>}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <ConversionManager clientId={clientId} conversions={convDtos} canManage={canManage} />

      <p className="text-xs text-muted-foreground">
        Landing-page experiments and A/B test tracking build on these conversion definitions in a later iteration.
      </p>
    </div>
  );
}
