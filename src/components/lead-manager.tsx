"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { upsertLeadAction, setLeadStatusAction, deleteLeadAction, type LeadState } from "@/lib/actions/leads";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, Select, Badge } from "@/components/ui/misc";
import { LEAD_STATUSES, LEAD_STATUS_META, LEAD_SOURCES, LEAD_SOURCE_LABEL } from "@/lib/leads";
import type { LeadStatus, LeadSource } from "@prisma/client";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { format } from "date-fns";

export interface LeadDTO {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  course: string | null;
  source: LeadSource;
  campaign: string | null;
  landingPage: string | null;
  status: LeadStatus;
  quality: string | null;
  assignedCounsellor: string | null;
  notes: string | null;
  capturedAt: string;
}

export function LeadManager({ clientId, leads, canManage, canDelete }: {
  clientId: string; leads: LeadDTO[]; canManage: boolean; canDelete: boolean;
}) {
  const [state, action, pending] = useActionState<LeadState, FormData>(upsertLeadAction, {});
  const [editing, setEditing] = useState<LeadDTO | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [sourceFilter, setSourceFilter] = useState<string>("");
  const [busy, startBusy] = useTransition();

  if (state.ok && showForm) setTimeout(() => setShowForm(false), 0);

  const filtered = useMemo(() => leads.filter((l) =>
    (!statusFilter || l.status === statusFilter) && (!sourceFilter || l.source === sourceFilter)
  ), [leads, statusFilter, sourceFilter]);

  function changeStatus(id: string, status: LeadStatus) { startBusy(async () => { await setLeadStatusAction(clientId, id, status); }); }
  function remove(id: string) { if (confirm("Delete this lead?")) startBusy(async () => { await deleteLeadAction(clientId, id); }); }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 w-44 text-sm">
            <option value="">All statuses</option>
            {LEAD_STATUSES.map((s) => <option key={s} value={s}>{LEAD_STATUS_META[s].label}</option>)}
          </Select>
          <Select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="h-8 w-44 text-sm">
            <option value="">All sources</option>
            {LEAD_SOURCES.map((s) => <option key={s} value={s}>{LEAD_SOURCE_LABEL[s]}</option>)}
          </Select>
        </div>
        {canManage && <Button size="sm" onClick={() => { setEditing(null); setShowForm(true); }}><Plus className="h-3.5 w-3.5" /> Add lead</Button>}
      </div>

      {showForm && canManage && (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold">{editing ? "Edit lead" : "New lead"}</h3>
            <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
          </div>
          {state.error && <p className="mb-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
          <form action={action} className="grid gap-4 sm:grid-cols-3" key={editing?.id ?? "new"}>
            <input type="hidden" name="clientId" value={clientId} />
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div className="space-y-1.5"><Label>Name *</Label><Input name="name" defaultValue={editing?.name ?? ""} required /></div>
            <div className="space-y-1.5"><Label>Phone</Label><Input name="phone" defaultValue={editing?.phone ?? ""} /></div>
            <div className="space-y-1.5"><Label>Email</Label><Input name="email" type="email" defaultValue={editing?.email ?? ""} /></div>
            <div className="space-y-1.5"><Label>Course / interest</Label><Input name="course" defaultValue={editing?.course ?? ""} placeholder="e.g. MBBS" /></div>
            <div className="space-y-1.5"><Label>Source</Label>
              <Select name="source" defaultValue={editing?.source ?? "ORGANIC_SEARCH"}>{LEAD_SOURCES.map((s) => <option key={s} value={s}>{LEAD_SOURCE_LABEL[s]}</option>)}</Select>
            </div>
            <div className="space-y-1.5"><Label>Status</Label>
              <Select name="status" defaultValue={editing?.status ?? "NEW"}>{LEAD_STATUSES.map((s) => <option key={s} value={s}>{LEAD_STATUS_META[s].label}</option>)}</Select>
            </div>
            <div className="space-y-1.5"><Label>Campaign</Label><Input name="campaign" defaultValue={editing?.campaign ?? ""} /></div>
            <div className="space-y-1.5"><Label>Landing page</Label><Input name="landingPage" defaultValue={editing?.landingPage ?? ""} /></div>
            <div className="space-y-1.5"><Label>Quality</Label>
              <Select name="quality" defaultValue={editing?.quality ?? ""}><option value="">—</option><option value="Hot">Hot</option><option value="Warm">Warm</option><option value="Cold">Cold</option></Select>
            </div>
            <div className="space-y-1.5"><Label>Assigned counsellor</Label><Input name="assignedCounsellor" defaultValue={editing?.assignedCounsellor ?? ""} /></div>
            <div className="space-y-1.5 sm:col-span-3"><Label>Notes</Label><Textarea name="notes" defaultValue={editing?.notes ?? ""} /></div>
            <div className="sm:col-span-3 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" disabled={pending}>{pending ? "Saving…" : editing ? "Update" : "Add lead"}</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="px-4 py-2.5 font-medium">Lead</th>
              <th className="px-3 py-2.5 font-medium">Course</th>
              <th className="px-3 py-2.5 font-medium">Source</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
              <th className="px-3 py-2.5 font-medium">Counsellor</th>
              <th className="px-3 py-2.5 font-medium">Captured</th>
              {canManage && <th></th>}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={canManage ? 7 : 6} className="px-4 py-8 text-center text-muted-foreground">No leads match.</td></tr>
            ) : filtered.map((l) => (
              <tr key={l.id} className="border-b border-border/60 last:border-0">
                <td className="px-4 py-2.5">
                  <p className="font-medium">{l.name}</p>
                  <p className="text-xs text-muted-foreground">{[l.phone, l.email].filter(Boolean).join(" · ") || "—"}</p>
                </td>
                <td className="px-3 py-2.5 text-muted-foreground">{l.course ?? "—"}</td>
                <td className="px-3 py-2.5"><Badge tone="muted">{LEAD_SOURCE_LABEL[l.source]}</Badge></td>
                <td className="px-3 py-2.5">
                  {canManage ? (
                    <Select value={l.status} onChange={(e) => changeStatus(l.id, e.target.value as LeadStatus)} disabled={busy} className="h-7 w-48 text-xs">
                      {LEAD_STATUSES.map((s) => <option key={s} value={s}>{LEAD_STATUS_META[s].label}</option>)}
                    </Select>
                  ) : <Badge tone={LEAD_STATUS_META[l.status].tone}>{LEAD_STATUS_META[l.status].label}</Badge>}
                </td>
                <td className="px-3 py-2.5 text-muted-foreground">{l.assignedCounsellor ?? "—"}</td>
                <td className="px-3 py-2.5 text-muted-foreground">{format(new Date(l.capturedAt), "d MMM")}</td>
                {canManage && (
                  <td className="px-3 py-2.5">
                    <div className="flex gap-1">
                      <button onClick={() => { setEditing(l); setShowForm(true); }} className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                      {canDelete && <button onClick={() => remove(l.id)} className="rounded p-1 text-muted-foreground hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>}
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
