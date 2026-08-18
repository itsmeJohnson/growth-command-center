import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { aeoBuckets } from "@/lib/phase6";
import { AeoManager, type AeoDTO } from "@/components/aeo-manager";
import { Card } from "@/components/ui/card";
import { InfoDot } from "@/components/ui/misc";
import { Sparkles } from "lucide-react";

function Stat({ label, value, tone = "", hint }: { label: string; value: number; tone?: string; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-1.5"><p className="text-xs text-muted-foreground">{label}</p>{hint && <InfoDot text={hint} />}</div>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${tone}`}>{value}</p>
    </Card>
  );
}

export default async function AeoPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client } = await requireClientAccess(clientId);
  const targets = await prisma.aeoTarget.findMany({ where: { clientId }, orderBy: [{ status: "asc" }, { updatedAt: "desc" }] });
  const b = aeoBuckets(targets);
  const dtos: AeoDTO[] = targets.map((t) => ({ id: t.id, query: t.query, engine: t.engine, targetUrl: t.targetUrl, status: t.status, priority: t.priority, notes: t.notes }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><Sparkles className="h-5 w-5 text-accent" /> AEO / GEO</h1>
        <p className="text-sm text-muted-foreground">
          Where {client.name} appears in <strong>answer engines</strong> — Google AI Overviews, featured snippets, and AI assistants like ChatGPT &amp; Perplexity.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        <Stat label="Tracked questions" value={b.total} />
        <Stat label="Cited" value={b.cited} tone="text-success" hint="Questions where an answer engine cites or shows you." />
        <Stat label="In progress" value={b.inProgress} tone="text-accent" />
        <Stat label="Not present" value={b.notPresent} tone="text-muted-foreground" />
        <Stat label="Lost" value={b.lost} tone="text-danger" hint="Previously cited, no longer appearing." />
      </div>

      <AeoManager clientId={clientId} targets={dtos} canManage={Can.createTasks(user.role)} />

      <p className="text-xs text-muted-foreground">
        Answer-engine presence is verified manually — there is no official ranking API for AI answers, so we never show a fabricated “score.”
      </p>
    </div>
  );
}
