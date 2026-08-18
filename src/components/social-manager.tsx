"use client";

import { useActionState, useState, useTransition } from "react";
import { upsertSocialProfileAction, deleteSocialProfileAction, type Phase6State } from "@/lib/actions/phase6";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, Select, Badge } from "@/components/ui/misc";
import { SOCIAL_PLATFORMS, SOCIAL_PLATFORM_LABEL } from "@/lib/phase6";
import type { SocialPlatform } from "@prisma/client";
import { Pencil, Plus, Trash2, X, ExternalLink } from "lucide-react";
import { format } from "date-fns";

export interface SocialDTO {
  id: string; platform: SocialPlatform; handle: string; url: string | null; followers: number | null; followersAsOf: string | null; notes: string | null;
}

export function SocialManager({ clientId, profiles, canManage }: { clientId: string; profiles: SocialDTO[]; canManage: boolean }) {
  const [state, action, pending] = useActionState<Phase6State, FormData>(upsertSocialProfileAction, {});
  const [editing, setEditing] = useState<SocialDTO | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, startBusy] = useTransition();
  if (state.ok && showForm) setTimeout(() => setShowForm(false), 0);
  function remove(id: string) { if (confirm("Delete this profile?")) startBusy(async () => { await deleteSocialProfileAction(clientId, id); }); }

  return (
    <div className="space-y-4">
      {canManage && <div className="flex justify-end"><Button size="sm" onClick={() => { setEditing(null); setShowForm(true); }}><Plus className="h-3.5 w-3.5" /> Add profile</Button></div>}

      {showForm && canManage && (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold">{editing ? "Edit profile" : "New social profile"}</h3>
            <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
          </div>
          {state.error && <p className="mb-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
          <form action={action} className="grid gap-4 sm:grid-cols-2" key={editing?.id ?? "new"}>
            <input type="hidden" name="clientId" value={clientId} />
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div className="space-y-1.5"><Label>Platform</Label>
              <Select name="platform" defaultValue={editing?.platform ?? "INSTAGRAM"}>{SOCIAL_PLATFORMS.map((p) => <option key={p} value={p}>{SOCIAL_PLATFORM_LABEL[p]}</option>)}</Select>
            </div>
            <div className="space-y-1.5"><Label>Handle *</Label><Input name="handle" defaultValue={editing?.handle ?? ""} placeholder="@mindcreed" required /></div>
            <div className="space-y-1.5"><Label>Followers (as recorded)</Label><Input name="followers" type="number" min={0} defaultValue={editing?.followers ?? ""} /></div>
            <div className="space-y-1.5"><Label>As of date</Label><Input name="followersAsOf" type="date" defaultValue={editing?.followersAsOf ?? ""} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label>Profile URL</Label><Input name="url" defaultValue={editing?.url ?? ""} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label>Notes</Label><Textarea name="notes" defaultValue={editing?.notes ?? ""} /></div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" disabled={pending}>{pending ? "Saving…" : editing ? "Update" : "Add"}</Button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {profiles.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground sm:col-span-2 lg:col-span-3">No social profiles added yet.</Card>
        ) : profiles.map((p) => (
          <Card key={p.id} className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <Badge tone="muted">{SOCIAL_PLATFORM_LABEL[p.platform]}</Badge>
                <p className="mt-1.5 text-sm font-medium">{p.handle}</p>
              </div>
              {canManage && (
                <div className="flex gap-1">
                  <button onClick={() => { setEditing(p); setShowForm(true); }} className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                  <button onClick={() => remove(p.id)} className="rounded p-1 text-muted-foreground hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              )}
            </div>
            <p className="mt-3 text-2xl font-bold tabular-nums">{p.followers !== null ? p.followers.toLocaleString("en-IN") : "—"}</p>
            <p className="text-xs text-muted-foreground">
              followers{p.followersAsOf ? ` · as of ${format(new Date(p.followersAsOf), "d MMM yyyy")}` : ""}
            </p>
            {p.url && <a href={p.url} className="mt-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">Open profile <ExternalLink className="h-3 w-3" /></a>}
          </Card>
        ))}
      </div>
    </div>
  );
}
