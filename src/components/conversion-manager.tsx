"use client";

import { useActionState, useState, useTransition } from "react";
import { addConversionAction, toggleConversionAction, deleteConversionAction, type ConversionState } from "@/lib/actions/conversions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Badge } from "@/components/ui/misc";
import { Plus, Trash2 } from "lucide-react";

export interface ConversionDTO {
  id: string;
  name: string;
  isPrimary: boolean;
  isEnabled: boolean;
}

function Toggle({ on, disabled, onClick, tone = "success" }: { on: boolean; disabled?: boolean; onClick: () => void; tone?: "success" | "info" }) {
  const bg = on ? (tone === "info" ? "bg-accent" : "bg-success") : "bg-muted-foreground/30";
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on}
      className={`relative h-5 w-9 rounded-full transition-colors disabled:opacity-50 ${bg}`}>
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${on ? "translate-x-4" : "translate-x-0.5"}`} />
    </button>
  );
}

export function ConversionManager({ clientId, conversions, canManage }: { clientId: string; conversions: ConversionDTO[]; canManage: boolean }) {
  const [state, action, pending] = useActionState<ConversionState, FormData>(addConversionAction, {});
  const [busy, startBusy] = useTransition();

  function toggle(id: string, field: "isPrimary" | "isEnabled", value: boolean) {
    startBusy(async () => { await toggleConversionAction(clientId, id, field, value); });
  }
  function remove(id: string) { if (confirm("Delete this conversion definition?")) startBusy(async () => { await deleteConversionAction(clientId, id); }); }

  return (
    <Card className="p-5">
      <h3 className="mb-1 text-sm font-semibold">Conversion definitions</h3>
      <p className="mb-4 text-xs text-muted-foreground">
        Choose which events count as conversions, and which are <strong>primary</strong>. Not every interaction is a lead — only the events you mark here count.
      </p>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="px-2 py-2 font-medium">Event</th>
              <th className="px-2 py-2 font-medium">Primary</th>
              <th className="px-2 py-2 font-medium">Enabled</th>
              {canManage && <th></th>}
            </tr>
          </thead>
          <tbody>
            {conversions.length === 0 ? (
              <tr><td colSpan={canManage ? 4 : 3} className="px-2 py-6 text-center text-muted-foreground">No conversions defined.</td></tr>
            ) : conversions.map((c) => (
              <tr key={c.id} className="border-b border-border/60 last:border-0">
                <td className="px-2 py-2.5">
                  <span className="font-medium">{c.name}</span>
                  {c.isPrimary && <Badge tone="info" className="ml-2">primary</Badge>}
                </td>
                <td className="px-2 py-2.5">{canManage ? <Toggle on={c.isPrimary} tone="info" disabled={busy} onClick={() => toggle(c.id, "isPrimary", !c.isPrimary)} /> : (c.isPrimary ? "Yes" : "—")}</td>
                <td className="px-2 py-2.5">{canManage ? <Toggle on={c.isEnabled} disabled={busy} onClick={() => toggle(c.id, "isEnabled", !c.isEnabled)} /> : (c.isEnabled ? "Yes" : "—")}</td>
                {canManage && <td className="px-2 py-2.5"><button onClick={() => remove(c.id)} className="rounded p-1 text-muted-foreground hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {canManage && (
        <form action={action} className="mt-4 flex items-end gap-2 border-t border-border pt-4">
          <input type="hidden" name="clientId" value={clientId} />
          <div className="flex-1">
            <Input name="name" placeholder="New conversion event (e.g. Brochure download)" required />
          </div>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground"><input type="checkbox" name="isPrimary" className="h-3.5 w-3.5" /> Primary</label>
          <Button type="submit" size="sm" disabled={pending}><Plus className="h-3.5 w-3.5" /> Add</Button>
        </form>
      )}
      {state.error && <p className="mt-2 text-xs text-danger">{state.error}</p>}
    </Card>
  );
}
