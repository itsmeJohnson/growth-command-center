"use client";

import { useActionState, useState, useTransition } from "react";
import { upsertRoadmapItemAction, deleteRoadmapItemAction, type RoadmapState } from "@/lib/actions/roadmap";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, Select, Badge } from "@/components/ui/misc";
import { Pencil, Plus, Trash2, X } from "lucide-react";

export interface RoadmapItemDTO {
  id: string;
  monthIndex: number;
  title: string;
  objective: string | null;
  deliverables: string[];
  status: string;
  completionPct: number;
  expectedOutcome: string | null;
  actualOutcome: string | null;
  notes: string | null;
}

const STATUS = ["PLANNED", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"];
const STATUS_TONE: Record<string, "muted" | "info" | "warning" | "success"> = {
  PLANNED: "muted", ACTIVE: "info", ON_HOLD: "warning", COMPLETED: "success", CANCELLED: "muted",
};

export function RoadmapBoard({ clientId, roadmapId, items, canEdit }: {
  clientId: string; roadmapId: string | null; items: RoadmapItemDTO[]; canEdit: boolean;
}) {
  const [state, action, pending] = useActionState<RoadmapState, FormData>(upsertRoadmapItemAction, {});
  const [editing, setEditing] = useState<RoadmapItemDTO | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, startBusy] = useTransition();

  if (state.ok && showForm) setTimeout(() => setShowForm(false), 0);

  function openNew() { setEditing(null); setShowForm(true); }
  function openEdit(i: RoadmapItemDTO) { setEditing(i); setShowForm(true); }
  function remove(id: string) { if (confirm("Delete this milestone?")) startBusy(async () => { await deleteRoadmapItemAction(clientId, id); }); }

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="flex justify-end">
          <Button size="sm" onClick={openNew}><Plus className="h-3.5 w-3.5" /> Add milestone</Button>
        </div>
      )}

      {showForm && canEdit && (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold">{editing ? "Edit milestone" : "New milestone"}</h3>
            <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
          </div>
          {state.error && <p className="mb-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
          <form action={action} className="grid gap-4 sm:grid-cols-2" key={editing?.id ?? "new"}>
            <input type="hidden" name="clientId" value={clientId} />
            {roadmapId && <input type="hidden" name="roadmapId" value={roadmapId} />}
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div className="space-y-1.5">
              <Label>Month #</Label>
              <Input name="monthIndex" type="number" min={1} defaultValue={editing?.monthIndex ?? items.length + 1} />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select name="status" defaultValue={editing?.status ?? "PLANNED"}>
                {STATUS.map((s) => <option key={s} value={s}>{s.replace("_", " ").toLowerCase()}</option>)}
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Title *</Label>
              <Input name="title" defaultValue={editing?.title ?? ""} placeholder="Month 4 — Visibility" required />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Objective</Label>
              <Textarea name="objective" defaultValue={editing?.objective ?? ""} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Deliverables</Label>
              <Textarea name="deliverables" defaultValue={editing?.deliverables.join("\n") ?? ""} placeholder="One per line" />
            </div>
            <div className="space-y-1.5">
              <Label>Completion %</Label>
              <Input name="completionPct" type="number" min={0} max={100} defaultValue={editing?.completionPct ?? 0} />
            </div>
            <div className="space-y-1.5">
              <Label>Expected outcome</Label>
              <Input name="expectedOutcome" defaultValue={editing?.expectedOutcome ?? ""} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Actual outcome</Label>
              <Input name="actualOutcome" defaultValue={editing?.actualOutcome ?? ""} />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" disabled={pending}>{pending ? "Saving…" : editing ? "Update" : "Add"}</Button>
            </div>
          </form>
        </Card>
      )}

      <div className="space-y-3">
        {items.map((item) => (
          <Card key={item.id} className="p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold">{item.title}</h3>
                  <Badge tone={STATUS_TONE[item.status]}>{item.status.replace("_", " ").toLowerCase()}</Badge>
                </div>
                {item.objective && <p className="mt-1 text-sm text-muted-foreground">{item.objective}</p>}
                {item.deliverables.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {item.deliverables.map((d) => <Badge key={d} tone="muted">{d}</Badge>)}
                  </div>
                )}
                {(item.expectedOutcome || item.actualOutcome) && (
                  <div className="mt-3 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                    {item.expectedOutcome && <p><span className="font-medium text-foreground">Expected:</span> {item.expectedOutcome}</p>}
                    {item.actualOutcome && <p><span className="font-medium text-foreground">Actual:</span> {item.actualOutcome}</p>}
                  </div>
                )}
              </div>
              <div className="w-28 shrink-0 text-right">
                <p className="text-2xl font-bold tabular-nums">{item.completionPct}%</p>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div className="h-full rounded-full bg-success" style={{ width: `${item.completionPct}%` }} />
                </div>
                {canEdit && (
                  <div className="mt-2 flex justify-end gap-1">
                    <button onClick={() => openEdit(item)} className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                    <button onClick={() => remove(item.id)} disabled={busy} className="rounded p-1 text-muted-foreground hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
