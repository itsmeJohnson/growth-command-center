import { requireClientAccess } from "@/lib/authz";
import { ModulePlaceholder } from "@/components/module-placeholder";

export default async function Module_performance({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  await requireClientAccess(clientId); // tenant-isolation guard
  return (
    <ModulePlaceholder
      title="Performance"
      phase="Phase 2"
      subtitle="A single view of visibility, traffic and engagement trends over time."
      bullets={["Trend charts for clicks, impressions, CTR and position","Compare current vs previous vs baseline","Device and country breakdowns","Top pages and top queries"]}
    />
  );
}
