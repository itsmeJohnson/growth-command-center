"use client";

import { useActionState, useState, useTransition } from "react";
import { upsertReputationAction, deleteReputationAction, type Phase6State } from "@/lib/actions/phase6";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, Select, Badge } from "@/components/ui/misc";
import { REPUTATION_TYPES, REPUTATION_TYPE_LABEL, SENTIMENTS, SENTIMENT_META } from "@/lib/phase6";
import type { ReputationType, Sentiment } from "@prisma/client";
import { Pencil, Plus, Trash2, X, ExternalLink } from "lucide-react";

export interface ReputationDTO {
  id: string; title: string; brandQuery: string | null; url: string | null; type: ReputationType; sentiment: Sentiment; position: number | null; notes: string | null;
}

export function ReputationManager({ clientId, items, canManage }: { clientId: string; items: ReputationDTO[]; canManage: boolean }) {
  const [state, action, pending] = useActionState<Phase6State, FormData>(upsertReputationAction, {});
  const [editing, setEditing] = useState<ReputationDTO | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, startBusy] = useTransition();
  if (state.ok && showForm) setTimeout(() => setShowForm(false), 0);
  function remove(id: string) { if (confirm("Delete this item?")) startBusy(async () => { await deleteReputationAction(clientId, id); }); }

  return (
    <div className="space-y-4">
      {canManage && <div className="flex justify-end"><Button size="sm" onClick={() => { setEditing(null); setShowForm(true); }}><Plus className="h-3.5 w-3.5" /> Add result</Button></div>}

      {showForm && canManage && (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold">{editing ? "Edit result" : "New brand result"}</h3>
            <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
          </div>
          {state.error && <p className="mb-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
          <form action={action} className="grid gap-4 sm:grid-cols-2" key={editing?.id ?? "new"}>
            <input type="hidden" name="clientId" value={clientId} />
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div className="space-y-1.5 sm:col-span-2"><Label>Result title *</Label><Input name="title" defaultValue={editing?.title ?? ""} placeholder="e.g. MindCreed – Google Reviews" required /></div>
            <div className="space-y-1.5"><Label>Brand query</Label><Input name="brandQuery" defaultValue={editing?.brandQuery ?? ""} placeholder="mindcreed reviews" /></div>
            <div className="space-y-1.5"><Label>SERP position</Label><Input name="position" type="number" min={1} defaultValue={editing?.position ?? ""} /></div>
            <div className="space-y-1.5"><Label>Type</Label>
              <Select name="type" defaultValue={editing?.type ?? "OWNED"}>{REPUTATION_TYPES.map((t) => <option key={t} value={t}>{REPUTATION_TYPE_LABEL[t]}</option>)}</Select>
            </div>
            <div className="space-y-1.5"><Label>Sentiment</Label>
              <Select name="sentiment" defaultValue={editing?.sentiment ?? "NEUTRAL"}>{SENTIMENTS.map((s) => <option key={s} value={s}>{SENTIMENT_META[s].label}</option>)}</Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2"><Label>URL</Label><Input name="url" defaultValue={editing?.url ?? ""} /></div>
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
              <th className="px-4 py-2.5 font-medium">Result</th>
              <th className="px-3 py-2.5 font-medium">Type</th>
              <th className="px-3 py-2.5 font-medium">Sentiment</th>
              <th className="px-3 py-2.5 font-medium">Pos.</th>
              {canManage && <th></th>}
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td colSpan={canManage ? 5 : 4} className="px-4 py-8 text-center text-muted-foreground">No brand results tracked yet.</td></tr>
            ) : items.map((it) => (
              <tr key={it.id} className="border-b border-border/60 last:border-0">
                <td className="px-4 py-2.5">
                  <p className="font-medium">{it.title}</p>
                  {it.brandQuery && <p className="text-xs text-muted-foreground">🔍 {it.brandQuery}{it.url ? <a href={it.url} className="ml-2 inline-flex items-center gap-0.5 hover:text-foreground">link <ExternalLink className="h-3 w-3" /></a> : null}</p>}
                </td>
                <td className="px-3 py-2.5"><Badge tone="muted">{REPUTATION_TYPE_LABEL[it.type]}</Badge></td>
                <td className="px-3 py-2.5"><Badge tone={SENTIMENT_META[it.sentiment].tone}>{SENTIMENT_META[it.sentiment].label}</Badge></td>
                <td className="px-3 py-2.5 tabular-nums text-muted-foreground">{it.position ?? "—"}</td>
                {canManage && (
                  <td className="px-3 py-2.5">
                    <div className="flex gap-1">
                      <button onClick={() => { setEditing(it); setShowForm(true); }} className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                      <button onClick={() => remove(it.id)} className="rounded p-1 text-muted-foreground hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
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
