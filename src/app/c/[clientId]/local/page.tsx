import { requireClientAccess } from "@/lib/authz";
import { ModulePlaceholder } from "@/components/module-placeholder";

export default async function Module_local({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  await requireClientAccess(clientId); // tenant-isolation guard
  return (
    <ModulePlaceholder
      title="Local SEO"
      phase="Phase 6"
      subtitle="Your visibility on Google Maps and the local pack."
      bullets={["Google Business Profile metrics","Calls, direction requests and website clicks","Reviews and ratings","Local ranking for priority areas"]}
    />
  );
}
