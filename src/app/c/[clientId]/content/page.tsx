import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { getContentUsage } from "@/lib/content";
import { billingPeriodKey } from "@/lib/workflow";
import { ContentBoard, type ContentDTO } from "@/components/content-board";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";

export default async function ContentPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client } = await requireClientAccess(clientId);
  const canManage = Can.createTasks(user.role);
  const canApprove = Can.approveContent(user.role);
  const canOverride = Can.editClientConfig(user.role);

  const [items, usage] = await Promise.all([
    prisma.contentItem.findMany({ where: { clientId }, orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }] }),
    getContentUsage(clientId, billingPeriodKey()),
  ]);

  const dtos: ContentDTO[] = items.map((i) => ({
    id: i.id, title: i.title, type: i.type, status: i.status,
    targetKeyword: i.targetKeyword, targetUrl: i.targetUrl, author: i.author,
    dueDate: i.dueDate ? i.dueDate.toISOString().slice(0, 10) : null,
    publishDate: i.publishDate ? i.publishDate.toISOString().slice(0, 10) : null,
    wordCount: i.wordCount, brief: i.brief, cta: i.cta, approvalStatus: i.approvalStatus,
  }));

  const pct = usage.limit > 0 ? Math.min(100, Math.round((usage.used / usage.limit) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Content</h1>
          <p className="text-sm text-muted-foreground">The content calendar and production pipeline for {client.name}.</p>
        </div>
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">This month&rsquo;s content allowance</p>
            <p className="text-xs text-muted-foreground">Billing period {usage.period} · billable assets in production</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold tabular-nums">{usage.used}<span className="text-sm font-normal text-muted-foreground"> / {usage.limit}</span></p>
            {usage.atLimit && <Badge tone={usage.overLimit ? "danger" : "warning"}>Package limit reached</Badge>}
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-secondary">
          <div className={`h-full rounded-full ${usage.overLimit ? "bg-danger" : usage.atLimit ? "bg-warning" : "bg-success"}`} style={{ width: `${pct}%` }} />
        </div>
      </Card>

      <ContentBoard clientId={clientId} items={dtos} canManage={canManage} canApprove={canApprove} canOverride={canOverride} />
    </div>
  );
}
