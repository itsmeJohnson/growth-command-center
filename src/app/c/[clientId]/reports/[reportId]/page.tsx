import Link from "next/link";
import { notFound } from "next/navigation";
import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { buildReportSnapshot, type ReportSnapshot } from "@/lib/reports";
import { ReportView } from "@/components/report-view";
import { FinalizeButton, PrintButton } from "@/components/report-actions";
import { Badge } from "@/components/ui/misc";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { format } from "date-fns";

export default async function ReportDetailPage({
  params,
}: {
  params: Promise<{ clientId: string; reportId: string }>;
}) {
  const { clientId, reportId } = await params;
  const { user, client } = await requireClientAccess(clientId);

  const report = await prisma.report.findFirst({ where: { id: reportId, clientId } });
  if (!report) notFound();

  const finalized = report.status === "FINALIZED";
  const canManage = Can.manageReports(user.role);

  // Finalized → render the frozen snapshot. Draft → compute a live preview.
  const snapshot: ReportSnapshot = finalized
    ? (report.snapshot as unknown as ReportSnapshot)
    : await buildReportSnapshot(clientId, report.periodLabel, report.periodStart, report.periodEnd);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <Link href={`/c/${clientId}/reports`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> All reports
        </Link>
        <div className="flex items-center gap-3">
          <PrintButton href={`/c/${clientId}/reports/${reportId}/print`} />
          {canManage && !finalized && <FinalizeButton clientId={clientId} reportId={reportId} />}
        </div>
      </div>

      {finalized ? (
        <div className="flex items-center gap-2 rounded-md bg-success/10 px-4 py-2.5 text-sm text-success">
          <LockKeyhole className="h-4 w-4" />
          Finalized {report.finalizedAt ? `on ${format(report.finalizedAt, "d MMM yyyy")}` : ""} — these figures are
          frozen and will not change even if live data updates later.
        </div>
      ) : (
        <div className="rounded-md bg-warning/10 px-4 py-2.5 text-sm text-warning">
          <Badge tone="warning" className="mr-2">Draft</Badge>
          Live preview — numbers reflect current data and will change until you finalize.
        </div>
      )}

      <ReportView snapshot={snapshot} clientName={client.name} />
    </div>
  );
}
