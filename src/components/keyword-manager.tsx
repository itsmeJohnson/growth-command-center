"use client";

import { useActionState, useState, useTransition } from "react";
import { upsertKeywordAction, deleteKeywordAction, type KeywordState } from "@/lib/actions/keywords";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea, Badge } from "@/components/ui/misc";
import { ArrowDown, ArrowUp, Minus, Pencil, Plus, Trash2, X } from "lucide-react";

export interface KeywordDTO {
  id: string;
  keyword: string;
  intent: string | null;
  category: string | null;
  targetUrl: string | null;
  priority: string;
  status: string | null;
  currentPosition: number | null;
  previousPosition: number | null;
  baselinePosition: number | null;
  bestPosition: number | null;
  searchVolume: number | null;
  difficulty: number | null;
  notes: string | null;
}

const CATEGORIES = ["COMMERCIAL", "TRANSACTIONAL", "INFORMATIONAL", "LOCAL", "BRAND", "COLLEGE_SPECIFIC", "COMPARISON", "QUESTION"];
const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"];

function fmt(p: number | null) {
  return p === null ? "—" : Number.isInteger(p) ? String(p) : p.toFixed(1);
}

function Move({ cur, prev }: { cur: number | null; prev: number | null }) {
  if (cur === null && prev !== null) return <Badge tone="danger">dropped</Badge>;
  if (cur !== null && prev === null) return <Badge tone="info">new</Badge>;
  if (cur === null || prev === null) return <span className="text-muted-foreground">—</span>;
  const delta = prev - cur;
  if (delta === 0) return <span className="inline-flex items-center gap-0.5 text-muted-foreground"><Minus className="h-3 w-3" />0</span>;
  return delta > 0 ? (
    <span className="inline-flex items-center gap-0.5 text-success"><ArrowUp className="h-3 w-3" />{delta}</span>
  ) : (
    <span className="inline-flex items-center gap-0.5 text-danger"><ArrowDown className="h-3 w-3" />{Math.abs(delta)}</span>
  );
}

export function KeywordManager({ clientId, keywords, canManage }: { clientId: string; keywords: KeywordDTO[]; canManage: boolean }) {
  const [state, action, pending] = useActionState<KeywordState, FormData>(upsertKeywordAction, {});
  const [editing, setEditing] = useState<KeywordDTO | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [deleting, startDelete] = useTransition();

  function openNew() {
    setEditing(null);
    setShowForm(true);
  }
  function openEdit(k: KeywordDTO) {
    setEditing(k);
    setShowForm(true);
  }
  function onDelete(id: string) {
    if (!confirm("Delete this keyword?")) return;
    startDelete(async () => {
      await deleteKeywordAction(clientId, id);
    });
  }

  // Close form on successful save.
  if (state.ok && showForm) setTimeout(() => setShowForm(false), 0);

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <Button size="sm" onClick={openNew}><Plus className="h-3.5 w-3.5" /> Add keyword</Button>
        </div>
      )}

      {showForm && canManage && (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold">{editing ? "Edit keyword" : "Add keyword"}</h3>
            <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
          </div>
          {state.error && <p className="mb-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
          <form action={action} className="grid gap-4 sm:grid-cols-3" key={editing?.id ?? "new"}>
            <input type="hidden" name="clientId" value={clientId} />
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Keyword *</Label>
              <Input name="keyword" defaultValue={editing?.keyword ?? ""} required />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select name="category" defaultValue={editing?.category ?? ""}>
                <option value="">—</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace("_", " ").toLowerCase()}</option>)}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Search intent</Label>
              <Input name="intent" defaultValue={editing?.intent ?? ""} placeholder="e.g. commercial" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Target URL</Label>
              <Input name="targetUrl" defaultValue={editing?.targetUrl ?? ""} placeholder="/mbbs-admissions" />
            </div>
            <div className="space-y-1.5">
              <Label>Current position</Label>
              <Input name="currentPosition" inputMode="decimal" defaultValue={editing?.currentPosition ?? ""} placeholder="—" />
            </div>
            <div className="space-y-1.5">
              <Label>Baseline position</Label>
              <Input name="baselinePosition" inputMode="decimal" defaultValue={editing?.baselinePosition ?? ""} placeholder="—" />
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select name="priority" defaultValue={editing?.priority ?? "MEDIUM"}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p.toLowerCase()}</option>)}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Search volume</Label>
              <Input name="searchVolume" inputMode="numeric" defaultValue={editing?.searchVolume ?? ""} placeholder="—" />
            </div>
            <div className="space-y-1.5">
              <Label>Difficulty</Label>
              <Input name="difficulty" inputMode="numeric" defaultValue={editing?.difficulty ?? ""} placeholder="—" />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Input name="status" defaultValue={editing?.status ?? "Tracking"} />
            </div>
            <div className="space-y-1.5 sm:col-span-3">
              <Label>Notes</Label>
              <Textarea name="notes" defaultValue={editing?.notes ?? ""} />
            </div>
            <div className="sm:col-span-3 flex justify-end gap-2">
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
              <th className="px-4 py-2.5 font-medium">Keyword</th>
              <th className="px-3 py-2.5 font-medium">Category</th>
              <th className="px-3 py-2.5 font-medium">Current</th>
              <th className="px-3 py-2.5 font-medium">Prev</th>
              <th className="px-3 py-2.5 font-medium">Baseline</th>
              <th className="px-3 py-2.5 font-medium">Best</th>
              <th className="px-3 py-2.5 font-medium">Move</th>
              {canManage && <th className="px-3 py-2.5 font-medium"></th>}
            </tr>
          </thead>
          <tbody>
            {keywords.length === 0 ? (
              <tr><td colSpan={canManage ? 8 : 7} className="px-4 py-8 text-center text-muted-foreground">No keywords tracked yet.</td></tr>
            ) : (
              keywords.map((k) => (
                <tr key={k.id} className="border-b border-border/60 last:border-0">
                  <td className="px-4 py-2.5">
                    <p className="font-medium">{k.keyword}</p>
                    {k.targetUrl && <p className="text-xs text-muted-foreground">{k.targetUrl}</p>}
                  </td>
                  <td className="px-3 py-2.5">{k.category ? <Badge tone="muted">{k.category.replace("_", " ").toLowerCase()}</Badge> : "—"}</td>
                  <td className="px-3 py-2.5 font-semibold tabular-nums">{fmt(k.currentPosition)}</td>
                  <td className="px-3 py-2.5 tabular-nums text-muted-foreground">{fmt(k.previousPosition)}</td>
                  <td className="px-3 py-2.5 tabular-nums text-muted-foreground">{fmt(k.baselinePosition)}</td>
                  <td className="px-3 py-2.5 tabular-nums text-muted-foreground">{fmt(k.bestPosition)}</td>
                  <td className="px-3 py-2.5"><Move cur={k.currentPosition} prev={k.previousPosition} /></td>
                  {canManage && (
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEdit(k)} className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                        <button onClick={() => onDelete(k.id)} disabled={deleting} className="rounded p-1 text-muted-foreground hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
