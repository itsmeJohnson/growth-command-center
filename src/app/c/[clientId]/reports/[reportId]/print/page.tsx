import { notFound } from "next/navigation";
import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { buildReportSnapshot, type ReportSnapshot } from "@/lib/reports";
import { ReportView } from "@/components/report-view";
import { AutoPrint } from "@/components/report-actions";

export default async function ReportPrintPage({
  params,
}: {
  params: Promise<{ clientId: string; reportId: string }>;
}) {
  const { clientId, reportId } = await params;
  const { client } = await requireClientAccess(clientId);

  const report = await prisma.report.findFirst({ where: { id: reportId, clientId } });
  if (!report) notFound();

  const snapshot: ReportSnapshot =
    report.status === "FINALIZED"
      ? (report.snapshot as unknown as ReportSnapshot)
      : await buildReportSnapshot(clientId, report.periodLabel, report.periodStart, report.periodEnd);

  return (
    <div className="mx-auto max-w-3xl bg-background p-8 print:p-0" data-report-print>
      <AutoPrint />
      <ReportView snapshot={snapshot} clientName={client.name} />
    </div>
  );
}
