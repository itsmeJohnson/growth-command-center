// Central registry of the metrics the portal understands.
// Each metric carries a plain-language explanation so the client never needs SEO fluency.
// `explain(value)` returns the business-language sentence shown under the raw number.

export type MetricFormat = "integer" | "decimal" | "percent" | "position";
export type MetricDirection = "up_good" | "down_good" | "neutral";
export type MetricTracking = "auto" | "manual";

export interface MetricDef {
  key: string;
  label: string; // short label, e.g. "Organic Users"
  unit?: string;
  format: MetricFormat;
  direction: MetricDirection;
  /** How this value is normally sourced: automatically (integration) or entered manually. */
  tracking: MetricTracking;
  /** Which integration would normally supply it (for the "Tracked automatically" attribution). */
  source: "GSC" | "GA4" | "GBP" | "CRM" | "MANUAL";
  tooltip: string; // one-line meaning
  explain: (value: number | null | undefined) => string; // business-language sentence
}

const n = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : new Intl.NumberFormat("en-IN").format(v);

export const METRICS: Record<string, MetricDef> = {
  organic_users: {
    key: "organic_users",
    label: "Organic Users",
    format: "integer",
    direction: "up_good",
    tracking: "auto",
    source: "GA4",
    tooltip: "People who reached your website from unpaid search results.",
    explain: (v) =>
      v == null
        ? "We'll show how many people found you through free Google search once analytics is connected."
        : `${n(v)} people visited your website from free (unpaid) Google search results.`,
  },
  organic_sessions: {
    key: "organic_sessions",
    label: "Organic Sessions",
    format: "integer",
    direction: "up_good",
    tracking: "auto",
    source: "GA4",
    tooltip: "Visits to your website that started from unpaid search.",
    explain: (v) =>
      v == null
        ? "Website visits from free search will appear here once analytics is connected."
        : `Your website had ${n(v)} visits that started from a free Google search.`,
  },
  organic_clicks: {
    key: "organic_clicks",
    label: "Organic Clicks",
    format: "integer",
    direction: "up_good",
    tracking: "auto",
    source: "GSC",
    tooltip: "Times searchers clicked your listing in Google results.",
    explain: (v) =>
      v == null
        ? "Once Search Console is connected we'll show how many times people clicked your site in Google."
        : `Searchers clicked through to your website ${n(v)} times from Google results.`,
  },
  search_impressions: {
    key: "search_impressions",
    label: "Search Impressions",
    format: "integer",
    direction: "up_good",
    tracking: "auto",
    source: "GSC",
    tooltip: "Times your website appeared in Google search results.",
    explain: (v) =>
      v == null
        ? "This is how often your website shows up in Google — visible once Search Console is connected."
        : `Your website appeared in Google search results ${n(v)} times (how often people saw you).`,
  },
  ctr: {
    key: "ctr",
    label: "Click-Through Rate",
    unit: "%",
    format: "percent",
    direction: "up_good",
    tracking: "auto",
    source: "GSC",
    tooltip: "Share of people who clicked after seeing your listing.",
    explain: (v) =>
      v == null
        ? "This shows how many searchers click after seeing you — available once Search Console is connected."
        : `Searchers clicked your website about ${v.toFixed(1)} times for every 100 times it appeared in Google.`,
  },
  avg_position: {
    key: "avg_position",
    label: "Average Position",
    format: "position",
    direction: "down_good",
    tracking: "auto",
    source: "GSC",
    tooltip: "Your typical ranking in Google (lower is better).",
    explain: (v) =>
      v == null
        ? "Your typical Google ranking will appear here once Search Console is connected."
        : `Your average ranking is around position ${v.toFixed(0)}. ${
            v > 10 && v <= 20
              ? "Pages ranking 11–20 are our next optimisation opportunity."
              : v <= 10
              ? "You're appearing on the first page for tracked terms."
              : "There's room to climb toward the first two pages."
          }`,
  },
  indexed_pages: {
    key: "indexed_pages",
    label: "Indexed Pages",
    format: "integer",
    direction: "up_good",
    tracking: "auto",
    source: "GSC",
    tooltip: "Pages of your site Google has stored and can show.",
    explain: (v) =>
      v == null
        ? "The number of your pages Google has stored will appear once Search Console is connected."
        : `Google has stored ${n(v)} of your pages and can show them in search results.`,
  },
  keywords_top3: {
    key: "keywords_top3",
    label: "Top 3 Keywords",
    format: "integer",
    direction: "up_good",
    tracking: "manual",
    source: "MANUAL",
    tooltip: "Search terms where you rank in the top 3 results.",
    explain: (v) =>
      v == null
        ? "Search terms where you rank in Google's top 3 will be tracked here."
        : `You rank in Google's top 3 results for ${n(v)} tracked search terms.`,
  },
  keywords_top10: {
    key: "keywords_top10",
    label: "Top 10 Keywords",
    format: "integer",
    direction: "up_good",
    tracking: "manual",
    source: "MANUAL",
    tooltip: "Search terms where you appear on page one of Google.",
    explain: (v) =>
      v == null
        ? "Search terms where you appear on page one of Google will be tracked here."
        : `You appear on page one of Google for ${n(v)} tracked search terms.`,
  },
  keywords_top20: {
    key: "keywords_top20",
    label: "Top 20 Keywords",
    format: "integer",
    direction: "up_good",
    tracking: "manual",
    source: "MANUAL",
    tooltip: "Search terms where you appear in the top 20 results.",
    explain: (v) =>
      v == null
        ? "Search terms within the top 20 results will be tracked here."
        : `You appear in Google's top 20 for ${n(v)} tracked search terms — close to page one.`,
  },
  organic_leads: {
    key: "organic_leads",
    label: "Organic Leads",
    format: "integer",
    direction: "up_good",
    tracking: "manual",
    source: "CRM",
    tooltip: "Enquiries that came from unpaid search.",
    explain: (v) =>
      v == null
        ? "Enquiries that came from free search will be counted here once lead tracking is set up."
        : `${n(v)} enquiries came from people who found you through free Google search.`,
  },
  qualified_leads: {
    key: "qualified_leads",
    label: "Qualified Leads",
    format: "integer",
    direction: "up_good",
    tracking: "manual",
    source: "CRM",
    tooltip: "Enquiries that matched your ideal customer.",
    explain: (v) =>
      v == null
        ? "Enquiries that match your ideal customer will be counted here once lead tracking is set up."
        : `${n(v)} of your enquiries were a genuine fit for your services.`,
  },
  phone_enquiries: {
    key: "phone_enquiries",
    label: "Phone Enquiries",
    format: "integer",
    direction: "up_good",
    tracking: "manual",
    source: "CRM",
    tooltip: "Enquiries received by phone.",
    explain: (v) => (v == null ? "Phone enquiries will be counted here." : `${n(v)} people enquired by phone.`),
  },
  whatsapp_enquiries: {
    key: "whatsapp_enquiries",
    label: "WhatsApp Enquiries",
    format: "integer",
    direction: "up_good",
    tracking: "manual",
    source: "CRM",
    tooltip: "Enquiries received via WhatsApp.",
    explain: (v) =>
      v == null ? "WhatsApp enquiries will be counted here." : `${n(v)} people enquired via WhatsApp.`,
  },
  form_submissions: {
    key: "form_submissions",
    label: "Form Submissions",
    format: "integer",
    direction: "up_good",
    tracking: "manual",
    source: "CRM",
    tooltip: "Enquiries received through website forms.",
    explain: (v) =>
      v == null ? "Website form submissions will be counted here." : `${n(v)} people submitted a form on your website.`,
  },
  gbp_calls: {
    key: "gbp_calls",
    label: "Google Business Calls",
    format: "integer",
    direction: "up_good",
    tracking: "auto",
    source: "GBP",
    tooltip: "Calls made from your Google Business Profile.",
    explain: (v) =>
      v == null
        ? "Calls from your Google Business Profile will appear once it's connected."
        : `${n(v)} people called you directly from your Google Business listing.`,
  },
  reviews_count: {
    key: "reviews_count",
    label: "Google Reviews",
    format: "integer",
    direction: "up_good",
    tracking: "manual",
    source: "GBP",
    tooltip: "Total reviews on your Google Business Profile.",
    explain: (v) =>
      v == null ? "Your review count will appear here." : `You have ${n(v)} reviews on your Google Business Profile.`,
  },
  referring_domains: {
    key: "referring_domains",
    label: "Referring Domains",
    format: "integer",
    direction: "up_good",
    tracking: "manual",
    source: "MANUAL",
    tooltip: "Other websites that link to yours.",
    explain: (v) =>
      v == null
        ? "The number of websites linking to you will be tracked here."
        : `${n(v)} other websites link to yours, which builds trust with Google.`,
  },
};

/** The metrics captured at baseline (Day 0), in display order. */
export const BASELINE_METRIC_KEYS: string[] = [
  "organic_users",
  "organic_sessions",
  "organic_clicks",
  "search_impressions",
  "ctr",
  "avg_position",
  "keywords_top3",
  "keywords_top10",
  "keywords_top20",
  "indexed_pages",
  "organic_leads",
  "phone_enquiries",
  "whatsapp_enquiries",
  "form_submissions",
  "qualified_leads",
  "reviews_count",
  "referring_domains",
];

/** KPI cards shown on the executive dashboard, in order. */
export const DASHBOARD_KPI_KEYS: string[] = [
  "organic_users",
  "organic_clicks",
  "search_impressions",
  "avg_position",
  "keywords_top3",
  "keywords_top10",
  "organic_leads",
  "qualified_leads",
];

export function getMetric(key: string): MetricDef | undefined {
  return METRICS[key];
}

export function formatMetricValue(def: MetricDef, value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  switch (def.format) {
    case "percent":
      return `${value.toFixed(1)}%`;
    case "position":
      return value.toFixed(1);
    case "decimal":
      return value.toFixed(1);
    default:
      return new Intl.NumberFormat("en-IN").format(value);
  }
}
