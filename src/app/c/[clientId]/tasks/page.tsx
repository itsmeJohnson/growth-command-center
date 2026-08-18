import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can, INTERNAL_ROLES } from "@/lib/rbac";
import { TaskBoard, type TaskDTO } from "@/components/task-board";

export default async function TasksPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client } = await requireClientAccess(clientId);
  const canManage = Can.createTasks(user.role);

  // Clients only see client-visible tasks; internal staff see everything.
  const tasks = await prisma.task.findMany({
    where: { clientId, ...(canManage ? {} : { isClientVisible: true }) },
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    include: { assignee: { select: { name: true } }, _count: { select: { comments: true } } },
  });

  const members = canManage
    ? await prisma.user.findMany({
        where: { organizationId: user.organizationId, role: { in: INTERNAL_ROLES } },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      })
    : [];

  const dtos: TaskDTO[] = tasks.map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    service: t.service,
    status: t.status,
    priority: t.priority,
    assigneeId: t.assigneeId,
    assigneeName: t.assignee?.name ?? null,
    startDate: t.startDate ? t.startDate.toISOString().slice(0, 10) : null,
    dueDate: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : null,
    isClientVisible: t.isClientVisible,
    beforeUrl: t.beforeUrl,
    afterUrl: t.afterUrl,
    evidenceUrl: t.evidenceUrl,
    result: t.result,
    notes: t.notes,
    commentCount: t._count.comments,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
        <p className="text-sm text-muted-foreground">
          The work in progress for {client.name}. {canManage ? "Toggle a task's visibility to control what the client sees." : "This is the work we're doing for you."}
        </p>
      </div>
      <TaskBoard clientId={clientId} tasks={dtos} members={members} canManage={canManage} currentUserId={user.id} />
    </div>
  );
}
