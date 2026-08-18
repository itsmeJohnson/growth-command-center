import type { Lead, LeadStatus, LeadSource } from "@prisma/client";

type Tone = "neutral" | "success" | "danger" | "warning" | "info" | "muted";

// ─── Lead statuses (spec §19) ───
export const LEAD_STATUSES: LeadStatus[] = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "COUNSELLING_SCHEDULED",
  "COUNSELLING_COMPLETED",
  "CONVERTED",
  "LOST",
  "INVALID",
];

export const LEAD_STATUS_META: Record<LeadStatus, { label: string; tone: Tone }> = {
  NEW: { label: "New", tone: "info" },
  CONTACTED: { label: "Contacted", tone: "neutral" },
  QUALIFIED: { label: "Qualified", tone: "info" },
  COUNSELLING_SCHEDULED: { label: "Counselling Scheduled", tone: "warning" },
  COUNSELLING_COMPLETED: { label: "Counselling Completed", tone: "warning" },
  CONVERTED: { label: "Converted", tone: "success" },
  LOST: { label: "Lost", tone: "danger" },
  INVALID: { label: "Invalid", tone: "muted" },
};

// A lead is "qualified or beyond" once it reaches QUALIFIED (spec §19 qualification rate).
const QUALIFIED_OR_BEYOND: LeadStatus[] = [
  "QUALIFIED",
  "COUNSELLING_SCHEDULED",
  "COUNSELLING_COMPLETED",
  "CONVERTED",
];

// ─── Lead sources (spec §19) ───
export const LEAD_SOURCES: LeadSource[] = [
  "ORGANIC_SEARCH",
  "GOOGLE_MAPS",
  "INSTAGRAM",
  "FACEBOOK",
  "YOUTUBE",
  "REFERRAL",
  "DIRECT",
  "PAID_SEARCH",
  "PAID_SOCIAL",
  "OTHER",
];

export const LEAD_SOURCE_LABEL: Record<LeadSource, string> = {
  ORGANIC_SEARCH: "Organic Search",
  GOOGLE_MAPS: "Google Maps",
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  YOUTUBE: "YouTube",
  REFERRAL: "Referral",
  DIRECT: "Direct",
  PAID_SEARCH: "Paid Search",
  PAID_SOCIAL: "Paid Social",
  OTHER: "Other",
};

// Sources considered "organic" (unpaid) — used to attribute organic contribution (spec §19/§9).
export const ORGANIC_SOURCES: LeadSource[] = ["ORGANIC_SEARCH", "GOOGLE_MAPS", "YOUTUBE", "REFERRAL", "DIRECT"];

export interface LeadStats {
  total: number;
  valid: number; // excludes INVALID
  qualified: number;
  converted: number;
  lost: number;
  invalid: number;
  organic: number;
  organicQualified: number;
  qualificationRate: number | null; // qualified / valid
  conversionRate: number | null; // converted / valid
  bySource: { source: LeadSource; count: number; qualified: number }[];
  byStatus: { status: LeadStatus; count: number }[];
}

/** Compute the lead analytics shown on the Leads dashboard (spec §19). Never invents numbers. */
export function computeLeadStats(leads: Pick<Lead, "status" | "source">[]): LeadStats {
  const total = leads.length;
  const invalid = leads.filter((l) => l.status === "INVALID").length;
  const valid = total - invalid;
  const qualified = leads.filter((l) => QUALIFIED_OR_BEYOND.includes(l.status)).length;
  const converted = leads.filter((l) => l.status === "CONVERTED").length;
  const lost = leads.filter((l) => l.status === "LOST").length;
  const organicLeads = leads.filter((l) => ORGANIC_SOURCES.includes(l.source));
  const organic = organicLeads.length;
  const organicQualified = organicLeads.filter((l) => QUALIFIED_OR_BEYOND.includes(l.status)).length;

  const bySource = LEAD_SOURCES.map((source) => {
    const rows = leads.filter((l) => l.source === source);
    return { source, count: rows.length, qualified: rows.filter((l) => QUALIFIED_OR_BEYOND.includes(l.status)).length };
  }).filter((s) => s.count > 0);

  const byStatus = LEAD_STATUSES.map((status) => ({ status, count: leads.filter((l) => l.status === status).length })).filter((s) => s.count > 0);

  return {
    total,
    valid,
    qualified,
    converted,
    lost,
    invalid,
    organic,
    organicQualified,
    qualificationRate: valid > 0 ? qualified / valid : null,
    conversionRate: valid > 0 ? converted / valid : null,
    bySource,
    byStatus,
  };
}
