import { redirect } from "next/navigation";
import { requireInternal } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { Card } from "@/components/ui/card";
import { Badge, SectionHeading, EmptyState } from "@/components/ui/misc";
import { formatDistanceToNow } from "date-fns";

export default async function AuditPage() {
  const user = await requireInternal();
  if (!Can.viewAuditLog(user.role)) redirect("/admin");

  const logs = await prisma.activityLog.findMany({
    where: { organizationId: user.organizationId },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { user: { select: { name: true } } },
  });

  return (
    <div>
      <SectionHeading title="Audit log" description="Security-relevant actions across your organisation. Secrets are never logged." />
      {logs.length === 0 ? (
        <EmptyState title="No activity yet" />
      ) : (
        <Card className="divide-y divide-border">
          {logs.map((log) => (
            <div key={log.id} className="flex items-center justify-between px-5 py-3 text-sm">
              <div className="flex items-center gap-3">
                <Badge tone="muted">{log.action}</Badge>
                <span className="text-muted-foreground">
                  {log.user?.name ?? "System"}
                  {log.entityType ? ` · ${log.entityType}` : ""}
                </span>
              </div>
              <span className="text-xs text-muted-foreground" title={log.createdAt.toISOString()}>
                {formatDistanceToNow(log.createdAt, { addSuffix: true })}
              </span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
