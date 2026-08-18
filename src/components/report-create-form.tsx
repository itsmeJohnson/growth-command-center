"use client";

import { useActionState, useState } from "react";
import { createReportAction, type ReportState } from "@/lib/actions/reports";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/misc";
import { Plus } from "lucide-react";

export function ReportCreateForm({ clientId }: { clientId: string }) {
  const [state, action, pending] = useActionState<ReportState, FormData>(createReportAction, {});
  const [open, setOpen] = useState(false);
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
  const label = now.toLocaleString("en-IN", { month: "long", year: "numeric" });

  if (!open) return <Button size="sm" onClick={() => setOpen(true)}><Plus className="h-3.5 w-3.5" /> New report</Button>;

  return (
    <Card className="p-5">
      {state.error && <p className="mb-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
      <form action={action} className="grid gap-4 sm:grid-cols-4">
        <input type="hidden" name="clientId" value={clientId} />
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Period label</Label>
          <Input name="periodLabel" defaultValue={label} />
        </div>
        <div className="space-y-1.5">
          <Label>Period start</Label>
          <Input name="periodStart" type="date" defaultValue={start} />
        </div>
        <div className="space-y-1.5">
          <Label>Period end</Label>
          <Input name="periodEnd" type="date" defaultValue={end} />
        </div>
        <div className="sm:col-span-4 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create draft"}</Button>
        </div>
      </form>
    </Card>
  );
}
