import Link from "next/link";
import { redirect } from "next/navigation";
import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { BaselineForm } from "@/components/baseline-form";
import { BASELINE_METRIC_KEYS } from "@/lib/metrics";
import { ArrowLeft } from "lucide-react";

export default async function BaselineEditorPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client } = await requireClientAccess(clientId);
  if (!Can.editBaseline(user.role)) redirect(`/admin/clients/${clientId}`);

  const baseline = await prisma.baseline.findUnique({
    where: { clientId },
    include: { metrics: true },
  });
  if (!baseline) redirect(`/admin/clients/${clientId}`);

  const byKey = new Map(baseline.metrics.map((m) => [m.metricKey, m]));
  const metrics = BASELINE_METRIC_KEYS.map((key) => {
    const m = byKey.get(key);
    return {
      metricKey: key,
      value: m?.value ?? null,
      isAvailable: m?.isAvailable ?? false,
      source: m?.source ?? "MANUAL",
    };
  });

  return (
    <div className="mx-auto max-w-4xl">
      <Link href={`/admin/clients/${clientId}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to {client.name}
      </Link>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Baseline — {client.name}</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Record where the client stood on Day 0. Once locked, these values become the permanent “before” reference for every report.
      </p>
      <BaselineForm
        clientId={clientId}
        isLocked={baseline.isLocked}
        baselineDate={baseline.baselineDate.toISOString().slice(0, 10)}
        notes={baseline.notes ?? ""}
        metrics={metrics}
        canEdit={Can.editBaseline(user.role)}
      />
    </div>
  );
}
