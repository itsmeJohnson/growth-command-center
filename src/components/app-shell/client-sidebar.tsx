"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export interface FlatNavItem {
  key: string;
  label: string;
  href: string;
  section: string;
}

export function ClientSidebar({
  items,
  sections,
  clientName,
}: {
  items: FlatNavItem[];
  sections: { key: string; label: string }[];
  clientName: string;
}) {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 shrink-0 border-r border-border bg-card lg:block" data-internal-only="false">
      <div className="flex h-14 items-center gap-2 border-b border-border px-5">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
          {clientName.charAt(0)}
        </span>
        <span className="truncate text-sm font-semibold">{clientName}</span>
      </div>
      <nav className="flex flex-col gap-5 p-3">
        {sections.map((section) => {
          const secItems = items.filter((i) => i.section === section.key);
          if (secItems.length === 0) return null;
          return (
            <div key={section.key}>
              <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {section.label}
              </p>
              <div className="flex flex-col gap-0.5">
                {secItems.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      className={cn(
                        "rounded-md px-2.5 py-1.5 text-sm transition-colors",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                      )}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
