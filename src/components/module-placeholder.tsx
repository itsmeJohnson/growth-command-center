import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { Clock } from "lucide-react";

/** Honest placeholder for modules whose full functionality lands in a later phase (spec §46). */
export function ModulePlaceholder({
  title,
  subtitle,
  phase,
  bullets,
}: {
  title: string;
  subtitle: string;
  phase: string;
  bullets: string[];
}) {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <Badge tone="info" className="gap-1">
          <Clock className="h-3 w-3" /> {phase}
        </Badge>
      </div>
      <p className="mb-6 text-sm text-muted-foreground">{subtitle}</p>
      <Card className="p-6">
        <p className="mb-3 text-sm font-medium">This module will include:</p>
        <ul className="space-y-2 text-sm text-muted-foreground">
          {bullets.map((b) => (
            <li key={b} className="flex gap-2">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" />
              {b}
            </li>
          ))}
        </ul>
        <p className="mt-5 rounded-md bg-secondary px-3 py-2 text-xs text-muted-foreground">
          No sample metrics are shown here. Real figures appear only once the relevant integration is connected or data
          is entered — never fabricated.
        </p>
      </Card>
    </div>
  );
}
