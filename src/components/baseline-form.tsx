"use client";

import { useActionState, useState, useTransition } from "react";
import { saveBaselineAction, lockBaselineAction, type BaselineState } from "@/lib/actions/baseline";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, Select, Badge } from "@/components/ui/misc";
import { getMetric } from "@/lib/metrics";
import { LockKeyhole } from "lucide-react";

interface MetricRow {
  metricKey: string;
  value: number | null;
  isAvailable: boolean;
  source: string;
}

export function BaselineForm({
  clientId,
  isLocked,
  baselineDate,
  notes,
  metrics,
  canEdit,
}: {
  clientId: string;
  isLocked: boolean;
  baselineDate: string;
  notes: string;
  metrics: MetricRow[];
  canEdit: boolean;
}) {
  const [state, action, pending] = useActionState<BaselineState, FormData>(saveBaselineAction, {});
  const [locking, startLock] = useTransition();
  const [lockError, setLockError] = useState<string>();

  const readOnly = isLocked || !canEdit;

  function onLock() {
    if (!confirm("Lock this baseline permanently? Day-0 values can never be changed after locking.")) return;
    startLock(async () => {
      const res = await lockBaselineAction(clientId);
      if (res?.error) setLockError(res.error);
      else window.location.reload();
    });
  }

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="clientId" value={clientId} />

      {state.error && <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
      {state.ok && <p className="rounded-md bg-success/10 px-3 py-2 text-sm text-success">Baseline saved.</p>}
      {lockError && <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{lockError}</p>}

      <Card className="p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="baselineDate">Baseline date</Label>
            <Input id="baselineDate" name="baselineDate" type="date" defaultValue={baselineDate} disabled={readOnly} />
          </div>
        </div>
        <div className="mt-4 space-y-1.5">
          <Label htmlFor="notes">Baseline notes</Label>
          <Textarea id="notes" name="notes" defaultValue={notes} disabled={readOnly}
            placeholder="Data sources, evidence, context for the Day-0 snapshot." />
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Day-0 metrics</h3>
          <p className="text-xs text-muted-foreground">
            Leave “Available” unchecked for anything not yet measured — the portal shows “Baseline pending” rather than a fake zero.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pr-4 font-medium">Metric</th>
                <th className="py-2 pr-4 font-medium">Available</th>
                <th className="py-2 pr-4 font-medium">Value</th>
                <th className="py-2 pr-4 font-medium">Source</th>
              </tr>
            </thead>
            <tbody>
              {metrics.map((m) => {
                const def = getMetric(m.metricKey);
                return (
                  <tr key={m.metricKey} className="border-b border-border/60">
                    <td className="py-2 pr-4">
                      <span className="font-medium">{def?.label ?? m.metricKey}</span>
                    </td>
                    <td className="py-2 pr-4">
                      <input type="checkbox" name={`avail__${m.metricKey}`} defaultChecked={m.isAvailable} disabled={readOnly} className="h-4 w-4" />
                    </td>
                    <td className="py-2 pr-4">
                      <Input name={`metric__${m.metricKey}`} defaultValue={m.value ?? ""} disabled={readOnly}
                        className="h-8 w-32" placeholder="—" inputMode="decimal" />
                    </td>
                    <td className="py-2 pr-4">
                      <Select name={`source__${m.metricKey}`} defaultValue={m.source} disabled={readOnly} className="h-8 w-44">
                        <option value="MANUAL">Manual</option>
                        <option value="GOOGLE_SEARCH_CONSOLE">Search Console</option>
                        <option value="GA4">GA4</option>
                        <option value="GOOGLE_BUSINESS_PROFILE">Google Business Profile</option>
                        <option value="CRM">CRM</option>
                        <option value="IMPORTED_CSV">Imported CSV</option>
                      </Select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {readOnly ? (
        <div className="flex items-center gap-2 rounded-md bg-secondary px-4 py-3 text-sm">
          <LockKeyhole className="h-4 w-4 text-success" />
          {isLocked ? "This baseline is locked and immutable." : "You have read-only access."}
        </div>
      ) : (
        <div className="flex items-center justify-between">
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save baseline"}</Button>
          <Button type="button" variant="outline" onClick={onLock} disabled={locking}>
            <LockKeyhole className="h-4 w-4" /> {locking ? "Locking…" : "Lock baseline (permanent)"}
          </Button>
        </div>
      )}
    </form>
  );
}
