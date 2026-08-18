"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { postUpdateAction, type UpdateState } from "@/lib/actions/updates";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/misc";
import { Plus } from "lucide-react";

/** Internal-only composer for posting client-visible updates (spec §26). */
export function UpdateComposer({ clientId }: { clientId: string }) {
  const [state, action, pending] = useActionState<UpdateState, FormData>(postUpdateAction, {});
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) { ref.current?.reset(); setOpen(false); } }, [state.ok]);

  if (!open) {
    return (
      <button data-internal-only="true" onClick={() => setOpen(true)}
        className="mb-3 inline-flex items-center gap-1.5 rounded-md border border-dashed border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground">
        <Plus className="h-3.5 w-3.5" /> Post an update
      </button>
    );
  }

  return (
    <Card className="mb-3 p-4" data-internal-only="true">
      {state.error && <p className="mb-2 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
      <form ref={ref} action={action} className="space-y-3">
        <input type="hidden" name="clientId" value={clientId} />
        <Input name="title" placeholder="e.g. MBBS admission landing page published" required />
        <Textarea name="body" placeholder="Optional detail…" className="min-h-[60px]" />
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" name="isClientVisible" defaultChecked className="h-3.5 w-3.5" /> Visible to client
          </label>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={pending}>{pending ? "Posting…" : "Post update"}</Button>
          </div>
        </div>
      </form>
    </Card>
  );
}
