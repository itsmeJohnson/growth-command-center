"use client";

import { useEffect, useState } from "react";
import { Presentation, X } from "lucide-react";

/**
 * Presentation / client-meeting mode (spec §42). Toggling adds `presentation-mode`
 * to <body>, which hides any element marked [data-internal-only="true"] and enters
 * browser full-screen so the portal can be walked through live.
 */
export function PresentationToggle() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    document.body.classList.toggle("presentation-mode", on);
    return () => document.body.classList.remove("presentation-mode");
  }, [on]);

  async function enable() {
    setOn(true);
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {
      /* full-screen may be blocked; class toggle still applies */
    }
  }
  async function disable() {
    setOn(false);
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        /* ignore */
      }
    }
  }

  return on ? (
    <button
      onClick={disable}
      className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
    >
      <X className="h-4 w-4" /> Exit presentation
    </button>
  ) : (
    <button
      onClick={enable}
      data-internal-only="true"
      className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
    >
      <Presentation className="h-4 w-4" /> Presentation mode
    </button>
  );
}
