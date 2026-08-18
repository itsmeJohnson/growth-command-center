import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { computeLeadStats, LEAD_SOURCE_LABEL, LEAD_STATUS_META } from "@/lib/leads";
import { LeadManager, type LeadDTO } from "@/components/lead-manager";
import { Card } from "@/components/ui/card";
import { Badge, InfoDot, EmptyState } from "@/components/ui/misc";

function StatCard({ label, value, sub, tone = "", hint }: { label: string; value: string; sub?: string; tone?: string; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-1.5"><p className="text-xs text-muted-foreground">{label}</p>{hint && <InfoDot text={hint} />}</div>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${tone}`}>{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </Card>
  );
}

const pct = (v: number | null) => (v === null ? "—" : `${(v * 100).toFixed(0)}%`);

export default async function LeadsPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client, isReadOnly } = await requireClientAccess(clientId);

  const leads = await prisma.lead.findMany({ where: { clientId }, orderBy: { capturedAt: "desc" } });
  const stats = computeLeadStats(leads);

  const dtos: LeadDTO[] = leads.map((l) => ({
    id: l.id, name: l.name, phone: l.phone, email: l.email, course: l.course, source: l.source,
    campaign: l.campaign, landingPage: l.landingPage, status: l.status, quality: l.quality,
    assignedCounsellor: l.assignedCounsellor, notes: l.notes, capturedAt: l.capturedAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Leads</h1>
        <p className="text-sm text-muted-foreground">
          Every enquiry for {client.name}, its source, and whether it became a qualified lead.
        </p>
      </div>

      {leads.length === 0 ? (
        <EmptyState title="No leads yet" description={isReadOnly ? "Enquiries will appear here as they're captured." : "Add your first enquiry to start tracking source and quality."} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard label="Total leads" value={String(stats.total)} />
            <StatCard label="Qualified" value={String(stats.qualified)} tone="text-success" hint="Leads that reached Qualified or beyond." />
            <StatCard label="Qualification rate" value={pct(stats.qualificationRate)} sub="of valid leads" hint="Qualified ÷ valid leads (excludes invalid)." />
            <StatCard label="Converted" value={String(stats.converted)} tone="text-success" />
            <StatCard label="Conversion rate" value={pct(stats.conversionRate)} sub="of valid leads" hint="Converted ÷ valid leads." />
            <StatCard label="From organic" value={String(stats.organic)} sub={`${stats.organicQualified} qualified`} tone="text-accent" hint="Leads from unpaid sources (search, maps, referral, direct, YouTube)." />
          </div>

          <Card className="p-5">
            <h3 className="mb-3 text-sm font-semibold">Leads by source</h3>
            <div className="space-y-2">
              {stats.bySource.map((s) => {
                const width = stats.total > 0 ? Math.max(4, (s.count / stats.total) * 100) : 0;
                return (
                  <div key={s.source} className="flex items-center gap-3 text-sm">
                    <span className="w-32 shrink-0 text-muted-foreground">{LEAD_SOURCE_LABEL[s.source]}</span>
                    <div className="h-4 flex-1 overflow-hidden rounded bg-secondary">
                      <div className="h-full rounded bg-accent/60" style={{ width: `${width}%` }} />
                    </div>
                    <span className="w-24 shrink-0 text-right tabular-nums">{s.count} <span className="text-xs text-muted-foreground">({s.qualified} qual.)</span></span>
                  </div>
                );
              })}
            </div>
          </Card>

          <LeadManager clientId={clientId} leads={dtos} canManage={!isReadOnly} canDelete={Can.editClientConfig(user.role)} />
        </>
      )}
    </div>
  );
}
