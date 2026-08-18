"use client";

import { useState, useTransition } from "react";
import {
  disconnectIntegrationAction,
  listPropertiesAction,
  selectPropertyAction,
  syncNowAction,
} from "@/lib/actions/integrations";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, Select } from "@/components/ui/misc";
import type { IntegrationProvider } from "@prisma/client";
import { Link2, Link2Off, RefreshCw, Plug } from "lucide-react";

const SLUG: Record<string, string> = {
  GOOGLE_SEARCH_CONSOLE: "search-console",
  GA4: "ga4",
  GOOGLE_BUSINESS_PROFILE: "business-profile",
};

export interface IntegrationView {
  provider: IntegrationProvider;
  label: string;
  status: string;
  propertyId: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
  supportsAutoSync: boolean;
}

export function IntegrationCard({
  clientId,
  view,
  configured,
  canManage,
}: {
  clientId: string;
  view: IntegrationView;
  configured: boolean;
  canManage: boolean;
}) {
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [properties, setProperties] = useState<{ id: string; label: string }[] | null>(null);
  const connected = view.status === "CONNECTED" || view.status === "ERROR";

  function loadProps() {
    setMsg(null);
    start(async () => {
      const res = await listPropertiesAction(clientId, view.provider);
      if (res.error) setMsg({ tone: "err", text: res.error });
      else setProperties(res.properties ?? []);
    });
  }
  function selectProp(id: string) {
    if (!id) return;
    start(async () => {
      const res = await selectPropertyAction(clientId, view.provider, id);
      if (res.error) setMsg({ tone: "err", text: res.error });
      else setMsg({ tone: "ok", text: "Property selected." });
    });
  }
  function sync() {
    setMsg(null);
    start(async () => {
      const res = await syncNowAction(clientId, view.provider);
      setMsg(res.error ? { tone: "err", text: res.error } : { tone: "ok", text: res.message ?? "Synced." });
    });
  }
  function disconnect() {
    if (!confirm(`Disconnect ${view.label}? Stored tokens will be deleted.`)) return;
    start(async () => {
      await disconnectIntegrationAction(clientId, view.provider);
      setProperties(null);
      setMsg({ tone: "ok", text: "Disconnected." });
    });
  }

  const statusBadge =
    view.status === "CONNECTED" ? <Badge tone="success">Connected</Badge>
    : view.status === "ERROR" ? <Badge tone="danger">Error</Badge>
    : <Badge tone="warning">Not connected</Badge>;

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-secondary text-muted-foreground"><Plug className="h-4 w-4" /></span>
          <div>
            <p className="text-sm font-semibold">{view.label}</p>
            {view.lastSyncedAt && <p className="text-xs text-muted-foreground">Last synced {new Date(view.lastSyncedAt).toLocaleString("en-IN")}</p>}
          </div>
        </div>
        {statusBadge}
      </div>

      {!view.supportsAutoSync && (
        <p className="mt-3 rounded-md bg-secondary px-3 py-2 text-xs text-muted-foreground">
          Automatic sync via API arrives when Google grants access. Until then, metrics can be entered or imported by CSV.
        </p>
      )}

      {view.lastError && <p className="mt-3 rounded-md bg-danger/10 px-3 py-2 text-xs text-danger">Last error: {view.lastError}</p>}
      {msg && <p className={`mt-3 rounded-md px-3 py-2 text-xs ${msg.tone === "ok" ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>{msg.text}</p>}

      {canManage && view.supportsAutoSync && (
        <div className="mt-4">
          {!configured ? (
            <p className="rounded-md bg-warning/10 px-3 py-2 text-xs text-warning">
              Not configured on the server. Add <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> to enable OAuth.
            </p>
          ) : !connected ? (
            <a href={`/api/integrations/${SLUG[view.provider]}/connect?clientId=${clientId}`}>
              <Button size="sm"><Link2 className="h-3.5 w-3.5" /> Connect</Button>
            </a>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">Property:</span>
                {view.propertyId ? <Badge tone="info">{view.propertyId}</Badge> : <Badge tone="warning">none selected</Badge>}
              </div>
              {properties ? (
                <Select disabled={busy} defaultValue={view.propertyId ?? ""} onChange={(e) => selectProp(e.target.value)} className="max-w-md">
                  <option value="">Select a property…</option>
                  {properties.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </Select>
              ) : (
                <Button size="sm" variant="outline" onClick={loadProps} disabled={busy}>Load properties</Button>
              )}
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={sync} disabled={busy || !view.propertyId}><RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} /> Sync now</Button>
                <Button size="sm" variant="ghost" onClick={disconnect} disabled={busy}><Link2Off className="h-3.5 w-3.5" /> Disconnect</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
