import type { ServiceType } from "@prisma/client";

// The client-scoped navigation (spec §5). Each item can require a service to be enabled;
// items without `requires` always show. Modules for disabled services are hidden entirely.
export interface NavItem {
  key: string;
  label: string;
  href: (clientId: string) => string;
  requires?: ServiceType; // service that must be enabled for this module to appear
  section: "overview" | "seo" | "delivery" | "engagement" | "account";
}

export const CLIENT_NAV: NavItem[] = [
  { key: "dashboard", label: "Dashboard", section: "overview", href: (c) => `/c/${c}/dashboard` },
  { key: "performance", label: "Performance", section: "overview", href: (c) => `/c/${c}/performance` },

  { key: "seo", label: "SEO", section: "seo", requires: "SEO", href: (c) => `/c/${c}/seo` },
  { key: "keywords", label: "Keywords", section: "seo", requires: "SEO", href: (c) => `/c/${c}/keywords` },
  { key: "content", label: "Content", section: "seo", requires: "CONTENT", href: (c) => `/c/${c}/content` },
  { key: "local", label: "Local SEO", section: "seo", requires: "LOCAL_SEO", href: (c) => `/c/${c}/local` },
  { key: "aeo", label: "AEO / GEO", section: "seo", requires: "AEO", href: (c) => `/c/${c}/aeo` },
  { key: "serm", label: "SERM", section: "seo", requires: "SERM", href: (c) => `/c/${c}/serm` },
  { key: "social", label: "Social", section: "seo", requires: "SMO", href: (c) => `/c/${c}/social` },
  { key: "cro", label: "CRO", section: "seo", requires: "CRO", href: (c) => `/c/${c}/cro` },

  { key: "leads", label: "Leads", section: "engagement", href: (c) => `/c/${c}/leads` },

  { key: "tasks", label: "Tasks", section: "delivery", href: (c) => `/c/${c}/tasks` },
  { key: "roadmap", label: "Roadmap", section: "delivery", href: (c) => `/c/${c}/roadmap` },
  { key: "reports", label: "Reports", section: "delivery", href: (c) => `/c/${c}/reports` },
  { key: "documents", label: "Documents", section: "delivery", href: (c) => `/c/${c}/documents` },
  { key: "strategy", label: "Strategy", section: "delivery", href: (c) => `/c/${c}/strategy` },

  { key: "settings", label: "Settings", section: "account", href: (c) => `/c/${c}/settings` },
];

export const NAV_SECTIONS: { key: NavItem["section"]; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "seo", label: "Growth Modules" },
  { key: "engagement", label: "Engagement" },
  { key: "delivery", label: "Delivery" },
  { key: "account", label: "Account" },
];

/** Filter nav to only modules enabled for the client's services. */
export function visibleNav(enabledServices: ServiceType[]): NavItem[] {
  return CLIENT_NAV.filter((item) => !item.requires || enabledServices.includes(item.requires));
}
