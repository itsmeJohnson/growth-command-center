import Link from "next/link";
import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, SectionHeading } from "@/components/ui/misc";
import { ReportCreateForm } from "@/components/report-create-form";
import { format } from "date-fns";
import { FileText, ArrowRight } from "lucide-react";

export default async function ReportsPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client } = await requireClientAccess(clientId);
  const canManage = Can.manageReports(user.role);

  const reports = await prisma.report.findMany({
    where: { clientId },
    orderBy: [{ periodEnd: "desc" }, { createdAt: "desc" }],
  });

  return (
    <div className="space-y-5">
      <SectionHeading
        title="Reports"
        description={`Monthly growth reports for ${client.name}. Once finalized, a report's numbers are frozen permanently.`}
        action={canManage ? <ReportCreateForm clientId={clientId} /> : null}
      />

      {reports.length === 0 ? (
        <EmptyState title="No reports yet" description={canManage ? "Create a draft to preview it live, then finalize to lock the numbers." : "Your monthly reports will appear here."} />
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <Link key={r.id} href={`/c/${clientId}/reports/${r.id}`}>
              <Card className="flex items-center justify-between p-5 transition-colors hover:bg-secondary/40">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-md bg-accent/10 text-accent">
                    <FileText className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-medium">{r.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(r.periodStart, "d MMM")} – {format(r.periodEnd, "d MMM yyyy")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {r.status === "FINALIZED" ? (
                    <Badge tone="success">Finalized {r.finalizedAt ? `· ${format(r.finalizedAt, "d MMM")}` : ""}</Badge>
                  ) : (
                    <Badge tone="warning">Draft</Badge>
                  )}
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
