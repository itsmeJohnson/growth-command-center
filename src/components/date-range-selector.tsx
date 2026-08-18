"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

const RANGES = [
  { key: "7d", label: "Last 7 days" },
  { key: "28d", label: "Last 28 days" },
  { key: "3m", label: "Last 3 months" },
  { key: "6m", label: "Last 6 months" },
];

export function DateRangeSelector({ current }: { current: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function set(range: string) {
    const p = new URLSearchParams(params.toString());
    p.set("range", range);
    router.replace(`${pathname}?${p.toString()}`);
  }

  return (
    <div className="inline-flex rounded-md border border-border bg-card p-0.5 text-sm">
      {RANGES.map((r) => (
        <button
          key={r.key}
          onClick={() => set(r.key)}
          className={`rounded px-2.5 py-1 transition-colors ${
            current === r.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}
