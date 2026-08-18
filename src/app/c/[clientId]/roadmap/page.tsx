import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { RoadmapBoard, type RoadmapItemDTO } from "@/components/roadmap-board";
import { EmptyState } from "@/components/ui/misc";

export default async function RoadmapPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client } = await requireClientAccess(clientId);
  const canEdit = Can.editClientConfig(user.role);

  const roadmap = await prisma.roadmap.findFirst({
    where: { clientId },
    include: { items: { orderBy: { monthIndex: "asc" } } },
    orderBy: { createdAt: "asc" },
  });

  const items: RoadmapItemDTO[] = (roadmap?.items ?? []).map((i) => ({
    id: i.id,
    monthIndex: i.monthIndex,
    title: i.title,
    objective: i.objective,
    deliverables: i.deliverables,
    status: i.status,
    completionPct: i.completionPct,
    expectedOutcome: i.expectedOutcome,
    actualOutcome: i.actualOutcome,
    notes: i.notes,
  }));

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Roadmap</h1>
        <p className="text-sm text-muted-foreground">
          The plan for {client.name} — what we are doing each month and the outcome we are working toward.
        </p>
      </div>

      {items.length === 0 && !canEdit ? (
        <EmptyState title="No roadmap yet" description="Your growth roadmap will appear here." />
      ) : (
        <RoadmapBoard clientId={clientId} roadmapId={roadmap?.id ?? null} items={items} canEdit={canEdit} />
      )}
    </div>
  );
}
