import { PageSkeleton } from "@/components/ui/skeleton";

// Instant fallback shown in the layout's content area while any client module route loads,
// so navigation feels immediate instead of frozen.
export default function Loading() {
  return <PageSkeleton />;
}
