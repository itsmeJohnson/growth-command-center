"use client";

import { useActionState } from "react";
import { saveMonthlySnapshotAction, type MetricState } from "@/lib/actions/metrics";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/misc";
import { getMetric } from "@/lib/metrics";

export function MetricEntryForm({ clientId, metricKeys }: { clientId: string; metricKeys: string[] }) {
  const [state, action, pending] = useActionState<MetricState, FormData>(saveMonthlySnapshotAction, {});
  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const lastOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
  const label = now.toISOString().slice(0, 7);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="clientId" value={clientId} />
      {state.error && <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
      {state.ok && <p className="rounded-md bg-success/10 px-3 py-2 text-sm text-success">Snapshot saved.</p>}

      <Card className="p-5">
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="periodLabel">Period label</Label>
            <Input id="periodLabel" name="periodLabel" defaultValue={label} placeholder="2026-07" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="periodStart">Period start</Label>
            <Input id="periodStart" name="periodStart" type="date" defaultValue={firstOfMonth} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="periodEnd">Period end</Label>
            <Input id="periodEnd" name="periodEnd" type="date" defaultValue={lastOfMonth} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="source">Source</Label>
            <Select id="source" name="source" defaultValue="MANUAL">
              <option value="MANUAL">Manual</option>
              <option value="GOOGLE_SEARCH_CONSOLE">Search Console</option>
              <option value="GA4">GA4</option>
              <option value="GOOGLE_BUSINESS_PROFILE">Google Business Profile</option>
              <option value="CRM">CRM</option>
              <option value="IMPORTED_CSV">Imported CSV</option>
            </Select>
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <p className="mb-4 text-xs text-muted-foreground">
          Enter only the values you actually have. Blank fields are stored as “not recorded” — never as zero.
        </p>
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {metricKeys.map((k) => {
            const def = getMetric(k);
            return (
              <div key={k} className="space-y-1">
                <Label htmlFor={`m_${k}`} className="text-xs">
                  {def?.label ?? k}
                  {def?.unit ? ` (${def.unit})` : ""}
                </Label>
                <Input id={`m_${k}`} name={`metric__${k}`} inputMode="decimal" placeholder="—" className="h-8" />
              </div>
            );
          })}
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save snapshot"}</Button>
      </div>
    </form>
  );
}
