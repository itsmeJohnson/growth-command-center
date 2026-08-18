"use client";

import { useActionState, useState, useTransition } from "react";
import { upsertContentAction, setContentStatusAction, deleteContentAction, decideContentApprovalAction, type ContentState } from "@/lib/actions/content";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, Select, Badge } from "@/components/ui/misc";
import { CONTENT_BOARD_COLUMNS, CONTENT_STATUS_META, CONTENT_STATUSES, CONTENT_TYPES, CONTENT_TYPE_LABEL } from "@/lib/workflow";
import type { ContentStatus, ContentType } from "@prisma/client";
import { Check, Pencil, Plus, Trash2, X, MessageSquareWarning } from "lucide-react";
import { format } from "date-fns";

export interface ContentDTO {
  id: string;
  title: string;
  type: string;
  status: ContentStatus;
  targetKeyword: string | null;
  targetUrl: string | null;
  author: string | null;
  dueDate: string | null;
  publishDate: string | null;
  wordCount: number | null;
  brief: string | null;
  cta: string | null;
  approvalStatus: string | null;
}

export function ContentBoard({ clientId, items, canManage, canApprove, canOverride }: {
  clientId: string; items: ContentDTO[]; canManage: boolean; canApprove: boolean; canOverride: boolean;
}) {
  const [state, action, pending] = useActionState<ContentState, FormData>(upsertContentAction, {});
  const [editing, setEditing] = useState<ContentDTO | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, startBusy] = useTransition();

  if (state.ok && showForm) setTimeout(() => setShowForm(false), 0);

  const awaiting = items.filter((i) => i.status === "CLIENT_APPROVAL");

  function decide(id: string, decision: "approve" | "changes" | "reject") {
    let comment: string | undefined;
    if (decision !== "approve") {
      comment = prompt(decision === "changes" ? "What changes are needed?" : "Reason for rejection?") ?? undefined;
      if (comment === undefined) return;
    }
    startBusy(async () => { await decideContentApprovalAction(clientId, id, decision, comment); });
  }
  function changeStatus(id: string, status: ContentStatus) { startBusy(async () => { await setContentStatusAction(clientId, id, status); }); }
  function remove(id: string) { if (confirm("Delete this content item?")) startBusy(async () => { await deleteContentAction(clientId, id); }); }

  return (
    <div className="space-y-5">
      {canApprove && awaiting.length > 0 && (
        <Card className="border-warning/40 p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><MessageSquareWarning className="h-4 w-4 text-warning" /> Awaiting your approval</h3>
          <div className="space-y-2">
            {awaiting.map((i) => (
              <div key={i.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3">
                <div>
                  <p className="text-sm font-medium">{i.title}</p>
                  <p className="text-xs text-muted-foreground">{CONTENT_TYPE_LABEL[i.type as ContentType]}{i.targetKeyword ? ` · ${i.targetKeyword}` : ""}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => decide(i.id, "approve")} disabled={busy}><Check className="h-3.5 w-3.5" /> Approve</Button>
                  <Button size="sm" variant="outline" onClick={() => decide(i.id, "changes")} disabled={busy}>Request changes</Button>
                  <Button size="sm" variant="ghost" onClick={() => decide(i.id, "reject")} disabled={busy}>Reject</Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {canManage && (
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { setEditing(null); setShowForm(true); }}><Plus className="h-3.5 w-3.5" /> New content</Button>
        </div>
      )}

      {showForm && canManage && (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold">{editing ? "Edit content" : "New content"}</h3>
            <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
          </div>
          {state.error && <p className="mb-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
          <form action={action} className="grid gap-4 sm:grid-cols-2" key={editing?.id ?? "new"}>
            <input type="hidden" name="clientId" value={clientId} />
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div className="space-y-1.5 sm:col-span-2"><Label>Title *</Label><Input name="title" defaultValue={editing?.title ?? ""} required /></div>
            <div className="space-y-1.5"><Label>Type</Label>
              <Select name="type" defaultValue={editing?.type ?? "BLOG"}>{CONTENT_TYPES.map((t) => <option key={t} value={t}>{CONTENT_TYPE_LABEL[t]}</option>)}</Select>
            </div>
            <div className="space-y-1.5"><Label>Status</Label>
              <Select name="status" defaultValue={editing?.status ?? "IDEA"}>{CONTENT_STATUSES.map((s) => <option key={s} value={s}>{CONTENT_STATUS_META[s].label}</option>)}</Select>
            </div>
            <div className="space-y-1.5"><Label>Target keyword</Label><Input name="targetKeyword" defaultValue={editing?.targetKeyword ?? ""} /></div>
            <div className="space-y-1.5"><Label>Search intent</Label><Input name="searchIntent" defaultValue={""} placeholder="e.g. informational" /></div>
            <div className="space-y-1.5"><Label>Target URL</Label><Input name="targetUrl" defaultValue={editing?.targetUrl ?? ""} /></div>
            <div className="space-y-1.5"><Label>Author</Label><Input name="author" defaultValue={editing?.author ?? ""} /></div>
            <div className="space-y-1.5"><Label>Due date</Label><Input name="dueDate" type="date" defaultValue={editing?.dueDate ?? ""} /></div>
            <div className="space-y-1.5"><Label>Publish date</Label><Input name="publishDate" type="date" defaultValue={editing?.publishDate ?? ""} /></div>
            <div className="space-y-1.5"><Label>Word count</Label><Input name="wordCount" type="number" defaultValue={editing?.wordCount ?? ""} /></div>
            <div className="space-y-1.5"><Label>CTA</Label><Input name="cta" defaultValue={editing?.cta ?? ""} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label>Brief</Label><Textarea name="brief" defaultValue={editing?.brief ?? ""} /></div>
            {canOverride && (
              <label className="sm:col-span-2 flex items-center gap-2 text-sm text-muted-foreground">
                <input type="checkbox" name="override" className="h-4 w-4" /> Override monthly package limit for this asset
              </label>
            )}
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" disabled={pending}>{pending ? "Saving…" : editing ? "Update" : "Create"}</Button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {CONTENT_BOARD_COLUMNS.map((col) => {
          const colItems = items.filter((i) => i.status === col);
          return (
            <div key={col} className="rounded-lg bg-secondary/40 p-2">
              <div className="flex items-center justify-between px-2 py-1.5">
                <Badge tone={CONTENT_STATUS_META[col].tone}>{CONTENT_STATUS_META[col].label}</Badge>
                <span className="text-xs text-muted-foreground">{colItems.length}</span>
              </div>
              <div className="space-y-2">
                {colItems.map((i) => (
                  <Card key={i.id} className="p-3">
                    <p className="text-sm font-medium">{i.title}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone="muted">{CONTENT_TYPE_LABEL[i.type as ContentType]}</Badge>
                      {i.publishDate && <span className="text-xs text-muted-foreground">{format(new Date(i.publishDate), "d MMM")}</span>}
                    </div>
                    {i.targetKeyword && <p className="mt-1 text-xs text-muted-foreground">🎯 {i.targetKeyword}</p>}
                    {canManage && (
                      <div className="mt-2 flex items-center gap-1 border-t border-border/60 pt-2">
                        <Select value={i.status} onChange={(e) => changeStatus(i.id, e.target.value as ContentStatus)} disabled={busy} className="h-7 flex-1 text-xs">
                          {CONTENT_STATUSES.map((s) => <option key={s} value={s}>{CONTENT_STATUS_META[s].label}</option>)}
                        </Select>
                        <button onClick={() => { setEditing(i); setShowForm(true); }} className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                        <button onClick={() => remove(i.id)} className="rounded p-1 text-muted-foreground hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
