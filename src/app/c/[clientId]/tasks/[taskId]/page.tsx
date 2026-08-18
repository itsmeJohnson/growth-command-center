import Link from "next/link";
import { notFound } from "next/navigation";
import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can, isInternal } from "@/lib/rbac";
import { TASK_STATUS_META, TASK_PRIORITY_META } from "@/lib/workflow";
import { SERVICE_META } from "@/lib/rbac";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { TaskCommentForm } from "@/components/task-comment-form";
import { format } from "date-fns";
import { ArrowLeft, ExternalLink } from "lucide-react";
import type { ServiceType } from "@prisma/client";

export default async function TaskDetailPage({ params }: { params: Promise<{ clientId: string; taskId: string }> }) {
  const { clientId, taskId } = await params;
  const { user, isReadOnly } = await requireClientAccess(clientId);
  const canManage = Can.createTasks(user.role);
  const internalUser = isInternal(user.role);

  const task = await prisma.task.findFirst({
    where: { id: taskId, clientId, ...(canManage ? {} : { isClientVisible: true }) },
    include: {
      assignee: { select: { name: true } },
      comments: {
        where: internalUser ? {} : { isInternal: false },
        orderBy: { createdAt: "asc" },
        include: { author: { select: { name: true } } },
      },
    },
  });
  if (!task) notFound();

  const proof = [
    task.beforeUrl && { label: "Before", url: task.beforeUrl },
    task.afterUrl && { label: "After", url: task.afterUrl },
    task.evidenceUrl && { label: "Evidence", url: task.evidenceUrl },
  ].filter(Boolean) as { label: string; url: string }[];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href={`/c/${clientId}/tasks`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All tasks
      </Link>

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{task.name}</h1>
          <Badge tone={TASK_STATUS_META[task.status].tone}>{TASK_STATUS_META[task.status].label}</Badge>
          <Badge tone={TASK_PRIORITY_META[task.priority].tone}>{task.priority.toLowerCase()}</Badge>
          {!task.isClientVisible && <Badge tone="muted" data-internal-only="true">Internal only</Badge>}
        </div>
        {task.description && <p className="mt-2 text-sm text-muted-foreground">{task.description}</p>}
      </div>

      <Card className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
        <Meta label="Service" value={task.service ? SERVICE_META[task.service as ServiceType].short : "—"} />
        <Meta label="Assignee" value={task.assignee?.name ?? "Unassigned"} />
        <Meta label="Due" value={task.dueDate ? format(task.dueDate, "d MMM yyyy") : "—"} />
        <Meta label="Completed" value={task.completedAt ? format(task.completedAt, "d MMM yyyy") : "—"} />
      </Card>

      {(proof.length > 0 || task.result) && (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Proof of work</h2>
          {task.result && <p className="mb-3 text-sm"><span className="text-muted-foreground">Result: </span>{task.result}</p>}
          <div className="flex flex-wrap gap-2">
            {proof.map((p) => (
              <a key={p.label} href={p.url} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-secondary">
                {p.label} <ExternalLink className="h-3 w-3" />
              </a>
            ))}
          </div>
        </Card>
      )}

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold">Comments</h2>
        <div className="space-y-3">
          {task.comments.length === 0 && <p className="text-sm text-muted-foreground">No comments yet.</p>}
          {task.comments.map((c) => (
            <div key={c.id} className="rounded-md border border-border/60 p-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-sm font-medium">{c.author.name}</span>
                <div className="flex items-center gap-2">
                  {c.isInternal && <Badge tone="muted" data-internal-only="true">internal</Badge>}
                  <span className="text-xs text-muted-foreground">{format(c.createdAt, "d MMM, HH:mm")}</span>
                </div>
              </div>
              <p className="text-sm">{c.body}</p>
            </div>
          ))}
        </div>
        {!isReadOnly && (
          <div className="mt-4 border-t border-border pt-4">
            <TaskCommentForm clientId={clientId} taskId={task.id} canMarkInternal={canManage} />
          </div>
        )}
      </Card>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  );
}
