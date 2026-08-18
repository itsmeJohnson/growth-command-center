"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { upsertTaskAction, setTaskStatusAction, deleteTaskAction, type TaskState } from "@/lib/actions/tasks";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, Select, Badge } from "@/components/ui/misc";
import {
  TASK_BOARD_COLUMNS,
  TASK_STATUS_META,
  TASK_STATUSES,
  TASK_PRIORITIES,
  TASK_PRIORITY_META,
} from "@/lib/workflow";
import { SERVICE_META, ALL_SERVICES } from "@/lib/rbac";
import type { TaskStatus } from "@prisma/client";
import { Eye, EyeOff, Pencil, Plus, Trash2, X, MessageSquare } from "lucide-react";
import { format, isPast } from "date-fns";

export interface TaskDTO {
  id: string;
  name: string;
  description: string | null;
  service: string | null;
  status: TaskStatus;
  priority: string;
  assigneeId: string | null;
  assigneeName: string | null;
  startDate: string | null;
  dueDate: string | null;
  isClientVisible: boolean;
  beforeUrl: string | null;
  afterUrl: string | null;
  evidenceUrl: string | null;
  result: string | null;
  notes: string | null;
  commentCount: number;
}

type Member = { id: string; name: string };
type Filter = "all" | "mine" | "overdue";
type View = "board" | "list";

function isOverdue(t: TaskDTO) {
  return t.dueDate && isPast(new Date(t.dueDate)) && t.status !== "COMPLETED" && t.status !== "CANCELLED";
}

export function TaskBoard({
  clientId,
  tasks,
  members,
  canManage,
  currentUserId,
}: {
  clientId: string;
  tasks: TaskDTO[];
  members: Member[];
  canManage: boolean;
  currentUserId: string;
}) {
  const [state, action, pending] = useActionState<TaskState, FormData>(upsertTaskAction, {});
  const [editing, setEditing] = useState<TaskDTO | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<View>("board");
  const [busy, startBusy] = useTransition();

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (filter === "mine") return t.assigneeId === currentUserId;
      if (filter === "overdue") return isOverdue(t);
      return true;
    });
  }, [tasks, filter, currentUserId]);

  if (state.ok && showForm) setTimeout(() => setShowForm(false), 0);

  function openNew() { setEditing(null); setShowForm(true); }
  function openEdit(t: TaskDTO) { setEditing(t); setShowForm(true); }
  function changeStatus(taskId: string, status: TaskStatus) {
    startBusy(async () => { await setTaskStatusAction(clientId, taskId, status); });
  }
  function remove(taskId: string) {
    if (!confirm("Delete this task?")) return;
    startBusy(async () => { await deleteTaskAction(clientId, taskId); });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-md border border-border bg-card p-0.5 text-sm">
          {(["all", "mine", "overdue"] as Filter[]).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`rounded px-2.5 py-1 capitalize ${filter === f ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              {f === "mine" ? "My tasks" : f}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-border bg-card p-0.5 text-sm">
            {(["board", "list"] as View[]).map((v) => (
              <button key={v} onClick={() => setView(v)}
                className={`rounded px-2.5 py-1 capitalize ${view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                {v}
              </button>
            ))}
          </div>
          {canManage && <Button size="sm" onClick={openNew}><Plus className="h-3.5 w-3.5" /> New task</Button>}
        </div>
      </div>

      {showForm && canManage && (
        <TaskForm clientId={clientId} editing={editing} members={members} action={action} pending={pending} error={state.error} onClose={() => setShowForm(false)} />
      )}

      {filtered.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">No tasks match this filter.</Card>
      ) : view === "board" ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {TASK_BOARD_COLUMNS.map((col) => {
            const items = filtered.filter((t) => t.status === col);
            return (
              <div key={col} className="rounded-lg bg-secondary/40 p-2">
                <div className="flex items-center justify-between px-2 py-1.5">
                  <Badge tone={TASK_STATUS_META[col].tone}>{TASK_STATUS_META[col].label}</Badge>
                  <span className="text-xs text-muted-foreground">{items.length}</span>
                </div>
                <div className="space-y-2">
                  {items.map((t) => (
                    <TaskCard key={t.id} clientId={clientId} task={t} canManage={canManage} onEdit={openEdit} onDelete={remove} onStatus={changeStatus} busy={busy} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">Task</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Priority</th>
                <th className="px-3 py-2.5 font-medium">Assignee</th>
                <th className="px-3 py-2.5 font-medium">Due</th>
                {canManage && <th></th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id} className="border-b border-border/60 last:border-0">
                  <td className="px-4 py-2.5">
                    <Link href={`/c/${clientId}/tasks/${t.id}`} className="font-medium hover:underline">{t.name}</Link>
                    {!t.isClientVisible && <span className="ml-2 text-xs text-muted-foreground">(internal)</span>}
                  </td>
                  <td className="px-3 py-2.5"><Badge tone={TASK_STATUS_META[t.status].tone}>{TASK_STATUS_META[t.status].label}</Badge></td>
                  <td className="px-3 py-2.5"><Badge tone={TASK_PRIORITY_META[t.priority as keyof typeof TASK_PRIORITY_META].tone}>{t.priority.toLowerCase()}</Badge></td>
                  <td className="px-3 py-2.5 text-muted-foreground">{t.assigneeName ?? "—"}</td>
                  <td className={`px-3 py-2.5 ${isOverdue(t) ? "font-medium text-danger" : "text-muted-foreground"}`}>{t.dueDate ? format(new Date(t.dueDate), "d MMM") : "—"}</td>
                  {canManage && (
                    <td className="px-3 py-2.5">
                      <div className="flex gap-1">
                        <button onClick={() => openEdit(t)} className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                        <button onClick={() => remove(t.id)} className="rounded p-1 text-muted-foreground hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function TaskCard({ clientId, task, canManage, onEdit, onDelete, onStatus, busy }: {
  clientId: string; task: TaskDTO; canManage: boolean;
  onEdit: (t: TaskDTO) => void; onDelete: (id: string) => void; onStatus: (id: string, s: TaskStatus) => void; busy: boolean;
}) {
  return (
    <Card className="p-3">
      <div className="flex items-start justify-between gap-2">
        <Link href={`/c/${clientId}/tasks/${task.id}`} className="text-sm font-medium hover:underline">{task.name}</Link>
        {task.isClientVisible ? <Eye className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /> : <EyeOff className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Badge tone={TASK_PRIORITY_META[task.priority as keyof typeof TASK_PRIORITY_META].tone}>{task.priority.toLowerCase()}</Badge>
        {task.service && <Badge tone="muted">{SERVICE_META[task.service as keyof typeof SERVICE_META]?.short ?? task.service}</Badge>}
        {task.commentCount > 0 && <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground"><MessageSquare className="h-3 w-3" />{task.commentCount}</span>}
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
        <span>{task.assigneeName ?? "Unassigned"}</span>
        <span className={isOverdue(task) ? "font-medium text-danger" : ""}>{task.dueDate ? format(new Date(task.dueDate), "d MMM") : ""}</span>
      </div>
      {canManage && (
        <div className="mt-3 flex items-center gap-1 border-t border-border/60 pt-2">
          <Select value={task.status} onChange={(e) => onStatus(task.id, e.target.value as TaskStatus)} disabled={busy} className="h-7 flex-1 text-xs">
            {TASK_STATUSES.map((s) => <option key={s} value={s}>{TASK_STATUS_META[s].label}</option>)}
          </Select>
          <button onClick={() => onEdit(task)} className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
          <button onClick={() => onDelete(task.id)} className="rounded p-1 text-muted-foreground hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      )}
    </Card>
  );
}

function TaskForm({ clientId, editing, members, action, pending, error, onClose }: {
  clientId: string; editing: TaskDTO | null; members: Member[];
  action: (fd: FormData) => void; pending: boolean; error?: string; onClose: () => void;
}) {
  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold">{editing ? "Edit task" : "New task"}</h3>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
      </div>
      {error && <p className="mb-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
      <form action={action} className="grid gap-4 sm:grid-cols-2" key={editing?.id ?? "new"}>
        <input type="hidden" name="clientId" value={clientId} />
        {editing && <input type="hidden" name="id" value={editing.id} />}
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Task name *</Label>
          <Input name="name" defaultValue={editing?.name ?? ""} required />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Description</Label>
          <Textarea name="description" defaultValue={editing?.description ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label>Service</Label>
          <Select name="service" defaultValue={editing?.service ?? ""}>
            <option value="">—</option>
            {ALL_SERVICES.map((s) => <option key={s} value={s}>{SERVICE_META[s].short}</option>)}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Assignee</Label>
          <Select name="assigneeId" defaultValue={editing?.assigneeId ?? ""}>
            <option value="">Unassigned</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Status</Label>
          <Select name="status" defaultValue={editing?.status ?? "BACKLOG"}>
            {TASK_STATUSES.map((s) => <option key={s} value={s}>{TASK_STATUS_META[s].label}</option>)}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Priority</Label>
          <Select name="priority" defaultValue={editing?.priority ?? "MEDIUM"}>
            {TASK_PRIORITIES.map((p) => <option key={p} value={p}>{TASK_PRIORITY_META[p].label}</option>)}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Start date</Label>
          <Input name="startDate" type="date" defaultValue={editing?.startDate ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label>Due date</Label>
          <Input name="dueDate" type="date" defaultValue={editing?.dueDate ?? ""} />
        </div>
        <div className="sm:col-span-2 mt-1 rounded-md border border-border p-3">
          <p className="mb-2 text-xs font-semibold text-muted-foreground">Proof of work (shown to the client on completed tasks)</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label>Before (URL)</Label><Input name="beforeUrl" defaultValue={editing?.beforeUrl ?? ""} placeholder="https://…" /></div>
            <div className="space-y-1.5"><Label>After (URL)</Label><Input name="afterUrl" defaultValue={editing?.afterUrl ?? ""} placeholder="https://…" /></div>
            <div className="space-y-1.5"><Label>Evidence (URL)</Label><Input name="evidenceUrl" defaultValue={editing?.evidenceUrl ?? ""} placeholder="https://…" /></div>
            <div className="space-y-1.5"><Label>Result</Label><Input name="result" defaultValue={editing?.result ?? ""} placeholder="e.g. Page speed improved" /></div>
          </div>
        </div>
        <label className="sm:col-span-2 flex items-center gap-2 text-sm">
          <input type="checkbox" name="isClientVisible" defaultChecked={editing ? editing.isClientVisible : true} className="h-4 w-4" />
          Visible to the client
        </label>
        <div className="sm:col-span-2 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : editing ? "Update task" : "Create task"}</Button>
        </div>
      </form>
    </Card>
  );
}
