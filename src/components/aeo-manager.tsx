"use client";

import { useActionState, useState, useTransition } from "react";
import { upsertAeoTargetAction, deleteAeoTargetAction, type Phase6State } from "@/lib/actions/phase6";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, Select, Badge } from "@/components/ui/misc";
import { AEO_ENGINES, AEO_ENGINE_LABEL, AEO_STATUSES, AEO_STATUS_META } from "@/lib/phase6";
import type { AeoEngine, AeoStatus } from "@prisma/client";
import { Pencil, Plus, Trash2, X, ExternalLink } from "lucide-react";

export interface AeoDTO {
  id: string; query: string; engine: AeoEngine; targetUrl: string | null; status: AeoStatus; priority: string; notes: string | null;
}

export function AeoManager({ clientId, targets, canManage }: { clientId: string; targets: AeoDTO[]; canManage: boolean }) {
  const [state, action, pending] = useActionState<Phase6State, FormData>(upsertAeoTargetAction, {});
  const [editing, setEditing] = useState<AeoDTO | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, startBusy] = useTransition();
  if (state.ok && showForm) setTimeout(() => setShowForm(false), 0);
  function remove(id: string) { if (confirm("Delete this AEO target?")) startBusy(async () => { await deleteAeoTargetAction(clientId, id); }); }

  return (
    <div className="space-y-4">
      {canManage && <div className="flex justify-end"><Button size="sm" onClick={() => { setEditing(null); setShowForm(true); }}><Plus className="h-3.5 w-3.5" /> Add target</Button></div>}

      {showForm && canManage && (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold">{editing ? "Edit target" : "New AEO/GEO target"}</h3>
            <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
          </div>
          {state.error && <p className="mb-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
          <form action={action} className="grid gap-4 sm:grid-cols-2" key={editing?.id ?? "new"}>
            <input type="hidden" name="clientId" value={clientId} />
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div className="space-y-1.5 sm:col-span-2"><Label>Question / query *</Label><Input name="query" defaultValue={editing?.query ?? ""} placeholder="e.g. how to get an MBBS seat in Karnataka" required /></div>
            <div className="space-y-1.5"><Label>Answer engine</Label>
              <Select name="engine" defaultValue={editing?.engine ?? "GOOGLE_AI_OVERVIEW"}>{AEO_ENGINES.map((e) => <option key={e} value={e}>{AEO_ENGINE_LABEL[e]}</option>)}</Select>
            </div>
            <div className="space-y-1.5"><Label>Status</Label>
              <Select name="status" defaultValue={editing?.status ?? "NOT_PRESENT"}>{AEO_STATUSES.map((s) => <option key={s} value={s}>{AEO_STATUS_META[s].label}</option>)}</Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2"><Label>Target URL</Label><Input name="targetUrl" defaultValue={editing?.targetUrl ?? ""} placeholder="/mbbs-admissions" /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label>Notes</Label><Textarea name="notes" defaultValue={editing?.notes ?? ""} /></div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" disabled={pending}>{pending ? "Saving…" : editing ? "Update" : "Add"}</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="px-4 py-2.5 font-medium">Question</th>
              <th className="px-3 py-2.5 font-medium">Engine</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
              {canManage && <th></th>}
            </tr>
          </thead>
          <tbody>
            {targets.length === 0 ? (
              <tr><td colSpan={canManage ? 4 : 3} className="px-4 py-8 text-center text-muted-foreground">No AEO/GEO targets tracked yet.</td></tr>
            ) : targets.map((t) => (
              <tr key={t.id} className="border-b border-border/60 last:border-0">
                <td className="px-4 py-2.5">
                  <p className="font-medium">{t.query}</p>
                  {t.targetUrl && <a href={t.targetUrl} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">{t.targetUrl} <ExternalLink className="h-3 w-3" /></a>}
                </td>
                <td className="px-3 py-2.5"><Badge tone="muted">{AEO_ENGINE_LABEL[t.engine]}</Badge></td>
                <td className="px-3 py-2.5"><Badge tone={AEO_STATUS_META[t.status].tone}>{AEO_STATUS_META[t.status].label}</Badge></td>
                {canManage && (
                  <td className="px-3 py-2.5">
                    <div className="flex gap-1">
                      <button onClick={() => { setEditing(t); setShowForm(true); }} className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                      <button onClick={() => remove(t.id)} className="rounded p-1 text-muted-foreground hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
