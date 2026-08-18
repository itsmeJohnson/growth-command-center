import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { sentimentBreakdown } from "@/lib/phase6";
import { ReputationManager, type ReputationDTO } from "@/components/reputation-manager";
import { Card } from "@/components/ui/card";
import { InfoDot } from "@/components/ui/misc";
import { ShieldCheck } from "lucide-react";

function Stat({ label, value, tone = "", hint }: { label: string; value: number; tone?: string; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-1.5"><p className="text-xs text-muted-foreground">{label}</p>{hint && <InfoDot text={hint} />}</div>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${tone}`}>{value}</p>
    </Card>
  );
}

export default async function SermPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client } = await requireClientAccess(clientId);
  const items = await prisma.reputationItem.findMany({ where: { clientId }, orderBy: [{ position: { sort: "asc", nulls: "last" } }, { updatedAt: "desc" }] });
  const s = sentimentBreakdown(items);
  const dtos: ReputationDTO[] = items.map((i) => ({ id: i.id, title: i.title, brandQuery: i.brandQuery, url: i.url, type: i.type, sentiment: i.sentiment, position: i.position, notes: i.notes }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><ShieldCheck className="h-5 w-5 text-accent" /> Reputation (SERM)</h1>
        <p className="text-sm text-muted-foreground">
          What people see when they search for {client.name} — the results on the brand&rsquo;s first page and how positive they are.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Tracked results" value={s.total} />
        <Stat label="Positive" value={s.positive} tone="text-success" />
        <Stat label="Neutral" value={s.neutral} tone="text-muted-foreground" />
        <Stat label="Negative" value={s.negative} tone="text-danger" hint="Results that reflect poorly — our priority to address." />
      </div>

      {s.total > 0 && (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-semibold">Sentiment of brand results</h3>
          <div className="flex h-4 w-full overflow-hidden rounded-full bg-secondary">
            {s.positive > 0 && <div className="h-full bg-success" style={{ width: `${(s.positive / s.total) * 100}%` }} title={`Positive ${s.positive}`} />}
            {s.neutral > 0 && <div className="h-full bg-muted-foreground/40" style={{ width: `${(s.neutral / s.total) * 100}%` }} title={`Neutral ${s.neutral}`} />}
            {s.negative > 0 && <div className="h-full bg-danger" style={{ width: `${(s.negative / s.total) * 100}%` }} title={`Negative ${s.negative}`} />}
          </div>
        </Card>
      )}

      <ReputationManager clientId={clientId} items={dtos} canManage={Can.createTasks(user.role)} />
    </div>
  );
}
