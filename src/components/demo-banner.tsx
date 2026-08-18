import { AlertTriangle } from "lucide-react";

/** Shown on every page of a demo client (spec §31). */
export function DemoBanner() {
  return (
    <div className="flex items-center justify-center gap-2 bg-warning px-4 py-1.5 text-center text-xs font-semibold uppercase tracking-wide text-warning-foreground">
      <AlertTriangle className="h-3.5 w-3.5" />
      Demo data — not actual client performance
    </div>
  );
}
