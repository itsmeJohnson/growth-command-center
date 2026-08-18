"use client";

import { useEffect, useState, useTransition } from "react";
import { finalizeReportAction } from "@/lib/actions/reports";
import { Button } from "@/components/ui/button";
import { Lock, Printer } from "lucide-react";

export function FinalizeButton({ clientId, reportId }: { clientId: string; reportId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  function finalize() {
    if (!confirm("Finalize this report? Its numbers will be frozen permanently and can never change, even if live data updates later.")) return;
    start(async () => {
      const res = await finalizeReportAction(clientId, reportId);
      if (res?.error) setError(res.error);
      else window.location.reload();
    });
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <Button onClick={finalize} disabled={pending}>
        <Lock className="h-4 w-4" /> {pending ? "Finalizing…" : "Finalize (lock)"}
      </Button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  );
}

export function PrintButton({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      <Button variant="outline">
        <Printer className="h-4 w-4" /> Download PDF
      </Button>
    </a>
  );
}

/** Auto-opens the browser print dialog on the print route (Save as PDF). */
export function AutoPrint() {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 500);
    return () => clearTimeout(t);
  }, []);
  return null;
}
