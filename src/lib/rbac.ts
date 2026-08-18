import type { UserRole, ServiceType } from "@prisma/client";

export const INTERNAL_ROLES: UserRole[] = ["SUPER_ADMIN", "ACCOUNT_MANAGER", "SPECIALIST"];
export const CLIENT_ROLES: UserRole[] = ["CLIENT_ADMIN", "CLIENT_VIEWER"];

export function isInternal(role: UserRole) {
  return INTERNAL_ROLES.includes(role);
}
export function isClientRole(role: UserRole) {
  return CLIENT_ROLES.includes(role);
}

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: "Super Admin",
  ACCOUNT_MANAGER: "Account Manager",
  SPECIALIST: "Specialist",
  CLIENT_ADMIN: "Client Admin",
  CLIENT_VIEWER: "Client Viewer",
};

/** Coarse capability checks used across server actions and UI. */
export const Can = {
  manageOrganization: (r: UserRole) => r === "SUPER_ADMIN",
  createClient: (r: UserRole) => r === "SUPER_ADMIN",
  editClientConfig: (r: UserRole) => r === "SUPER_ADMIN" || r === "ACCOUNT_MANAGER",
  managePackagesPricing: (r: UserRole) => r === "SUPER_ADMIN",
  manageUsers: (r: UserRole) => r === "SUPER_ADMIN",
  createTasks: (r: UserRole) => r === "SUPER_ADMIN" || r === "ACCOUNT_MANAGER" || r === "SPECIALIST",
  editBaseline: (r: UserRole) => r === "SUPER_ADMIN" || r === "ACCOUNT_MANAGER",
  viewAuditLog: (r: UserRole) => r === "SUPER_ADMIN",
  approveContent: (r: UserRole) => r === "SUPER_ADMIN" || r === "ACCOUNT_MANAGER" || r === "CLIENT_ADMIN",
  writeAny: (r: UserRole) => r !== "CLIENT_VIEWER",
  // Phase 2: internal staff record metrics, manage keywords, and finalize reports.
  manageMetrics: (r: UserRole) => INTERNAL_ROLES.includes(r),
  manageKeywords: (r: UserRole) => INTERNAL_ROLES.includes(r),
  manageReports: (r: UserRole) => INTERNAL_ROLES.includes(r),
};

// ─── Service catalogue ───────────────────────────────────────
export const SERVICE_META: Record<ServiceType, { label: string; short: string }> = {
  SEO: { label: "Search Engine Optimization", short: "SEO" },
  AEO: { label: "Answer Engine Optimization", short: "AEO" },
  GEO: { label: "Generative Engine Optimization", short: "GEO" },
  LOCAL_SEO: { label: "Local SEO", short: "Local SEO" },
  SERM: { label: "Search Engine Reputation Mgmt", short: "SERM" },
  SMO: { label: "Social Media Optimization", short: "SMO" },
  CONTENT: { label: "Content Marketing", short: "Content" },
  CRO: { label: "Conversion Rate Optimization", short: "CRO" },
  YOUTUBE: { label: "YouTube / Content Strategy", short: "YouTube" },
  ASO: { label: "App Store Optimization", short: "ASO" },
  PAID_ADS: { label: "Paid Advertising", short: "Paid Ads" },
};

export const ALL_SERVICES = Object.keys(SERVICE_META) as ServiceType[];

// Add-ons are never bundled automatically (spec §17).
export const ADDON_SERVICES: ServiceType[] = ["ASO", "PAID_ADS"];
