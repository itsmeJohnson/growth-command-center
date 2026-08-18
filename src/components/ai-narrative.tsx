"use client";

import { useState, useTransition } from "react";
import { generateAiNarrativeAction } from "@/lib/actions/insights";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";

export function AiNarrative({ clientId }: { clientId: string }) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<{ text?: string; notConfigured?: boolean; error?: string } | null>(null);

  function generate() {
    start(async () => {
      const res = await generateAiNarrativeAction(clientId);
      setState({ text: res.narrative, notConfigured: res.notConfigured, error: res.error });
    });
  }

  return (
    <div>
      {!state?.text && (
        <Button size="sm" variant="outline" onClick={generate} disabled={pending}>
          <Sparkles className="h-3.5 w-3.5" /> {pending ? "Generating…" : "Generate AI narrative"}
        </Button>
      )}
      {state?.notConfigured && (
        <p className="mt-2 rounded-md bg-warning/10 px-3 py-2 text-xs text-warning">
          AI narrative is not configured. Set <code>ANTHROPIC_API_KEY</code> to enable an AI-written summary grounded only on the data above.
        </p>
      )}
      {state?.error && <p className="mt-2 rounded-md bg-danger/10 px-3 py-2 text-xs text-danger">{state.error}</p>}
      {state?.text && (
        <div className="mt-2 rounded-md border border-accent/30 bg-accent/5 p-4">
          <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-accent">
            <Sparkles className="h-3.5 w-3.5" /> AI-generated summary
          </div>
          <p className="text-sm leading-relaxed">{state.text}</p>
          <p className="mt-2 text-[11px] text-muted-foreground">Generated from the cited data points only. Review before sharing.</p>
        </div>
      )}
    </div>
  );
}
