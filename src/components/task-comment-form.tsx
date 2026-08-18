"use client";

import { useActionState, useEffect, useRef } from "react";
import { addTaskCommentAction, type TaskState } from "@/lib/actions/tasks";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/misc";

export function TaskCommentForm({ clientId, taskId, canMarkInternal }: { clientId: string; taskId: string; canMarkInternal: boolean }) {
  const [state, action, pending] = useActionState<TaskState, FormData>(addTaskCommentAction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state.ok]);

  return (
    <form ref={ref} action={action} className="space-y-2">
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="taskId" value={taskId} />
      {state.error && <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
      <Textarea name="body" placeholder="Add a comment…" required className="min-h-[70px]" />
      <div className="flex items-center justify-between">
        {canMarkInternal ? (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" name="isInternal" className="h-3.5 w-3.5" /> Internal only (hidden from client)
          </label>
        ) : <span />}
        <Button type="submit" size="sm" disabled={pending}>{pending ? "Posting…" : "Comment"}</Button>
      </div>
    </form>
  );
}
