"use client";

import { useState, useTransition } from "react";
import { toggleServiceAction } from "@/lib/actions/services";
import type { ServiceType } from "@prisma/client";

export function ServiceToggle({
  clientId,
  type,
  label,
  isAddOn,
  enabled: initial,
  disabled,
}: {
  clientId: string;
  type: ServiceType;
  label: string;
  isAddOn: boolean;
  enabled: boolean;
  disabled?: boolean;
}) {
  const [enabled, setEnabled] = useState(initial);
  const [pending, start] = useTransition();

  function toggle() {
    if (disabled) return;
    const next = !enabled;
    setEnabled(next);
    start(async () => {
      const res = await toggleServiceAction(clientId, type, next);
      if (res?.error) setEnabled(!next); // revert on failure
    });
  }

  return (
    <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">{label}</span>
        {isAddOn && (
          <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">add-on</span>
        )}
      </div>
      <button
        type="button"
        onClick={toggle}
        disabled={disabled || pending}
        aria-pressed={enabled}
        className={`relative h-5 w-9 rounded-full transition-colors disabled:opacity-50 ${
          enabled ? "bg-success" : "bg-muted-foreground/30"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
            enabled ? "translate-x-4" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}
