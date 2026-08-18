"use client";

import { useActionState, useRef, useEffect, useTransition } from "react";
import { uploadDocumentAction, deleteDocumentAction, type DocState } from "@/lib/actions/documents";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label, Select, Badge } from "@/components/ui/misc";
import { format } from "date-fns";
import { Download, FileText, Trash2, Upload } from "lucide-react";

export interface DocDTO {
  id: string;
  name: string;
  category: string | null;
  url: string;
  mimeType: string | null;
  sizeBytes: number | null;
  uploadedBy: string | null;
  createdAt: string;
}

const CATEGORIES = ["audit", "report", "contract", "strategy", "keyword research", "competitor research", "brand", "image", "video", "other"];

function humanSize(bytes: number | null) {
  if (!bytes) return "";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0, n = bytes;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}

export function DocumentManager({ clientId, documents, canUpload, canDelete }: {
  clientId: string; documents: DocDTO[]; canUpload: boolean; canDelete: boolean;
}) {
  const [state, action, pending] = useActionState<DocState, FormData>(uploadDocumentAction, {});
  const ref = useRef<HTMLFormElement>(null);
  const [busy, startBusy] = useTransition();
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state.ok]);

  function remove(id: string) { if (confirm("Delete this document?")) startBusy(async () => { await deleteDocumentAction(clientId, id); }); }

  return (
    <div className="space-y-5">
      {canUpload && (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-semibold">Upload a document</h3>
          {state.error && <p className="mb-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
          {state.ok && <p className="mb-3 rounded-md bg-success/10 px-3 py-2 text-sm text-success">Uploaded.</p>}
          <form ref={ref} action={action} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="clientId" value={clientId} />
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select name="category" defaultValue="report" className="w-48">
                {CATEGORIES.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>File</Label>
              <input type="file" name="file" required className="block text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm" />
            </div>
            <Button type="submit" disabled={pending}><Upload className="h-4 w-4" /> {pending ? "Uploading…" : "Upload"}</Button>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">Max 15 MB. PDF, images, Office docs, CSV, MP4, ZIP.</p>
        </Card>
      )}

      {documents.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">No documents yet.</Card>
      ) : (
        <Card className="divide-y divide-border">
          {documents.map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-3 px-5 py-3">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-secondary text-muted-foreground"><FileText className="h-4 w-4" /></span>
                <div>
                  <p className="text-sm font-medium">{d.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {d.category && <span className="capitalize">{d.category} · </span>}
                    {humanSize(d.sizeBytes)} · {d.uploadedBy ?? "—"} · {format(new Date(d.createdAt), "d MMM yyyy")}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a href={d.url} target="_blank" rel="noopener noreferrer">
                  <Button variant="outline" size="sm"><Download className="h-3.5 w-3.5" /> Open</Button>
                </a>
                {canDelete && (
                  <button onClick={() => remove(d.id)} disabled={busy} className="rounded p-1.5 text-muted-foreground hover:bg-danger/10 hover:text-danger"><Trash2 className="h-4 w-4" /></button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
