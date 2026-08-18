import type { AeoEngine, AeoStatus, ReputationType, Sentiment, SocialPlatform } from "@prisma/client";

type Tone = "neutral" | "success" | "danger" | "warning" | "info" | "muted";

// ─── AEO / GEO ───
export const AEO_ENGINES: AeoEngine[] = ["GOOGLE_AI_OVERVIEW", "FEATURED_SNIPPET", "PEOPLE_ALSO_ASK", "CHATGPT", "PERPLEXITY", "GEMINI", "COPILOT", "OTHER"];
export const AEO_ENGINE_LABEL: Record<AeoEngine, string> = {
  GOOGLE_AI_OVERVIEW: "Google AI Overview",
  FEATURED_SNIPPET: "Featured Snippet",
  PEOPLE_ALSO_ASK: "People Also Ask",
  CHATGPT: "ChatGPT",
  PERPLEXITY: "Perplexity",
  GEMINI: "Gemini",
  COPILOT: "Copilot",
  OTHER: "Other",
};

export const AEO_STATUSES: AeoStatus[] = ["NOT_PRESENT", "IN_PROGRESS", "CITED", "LOST"];
export const AEO_STATUS_META: Record<AeoStatus, { label: string; tone: Tone }> = {
  NOT_PRESENT: { label: "Not present", tone: "muted" },
  IN_PROGRESS: { label: "In progress", tone: "info" },
  CITED: { label: "Cited", tone: "success" },
  LOST: { label: "Lost", tone: "danger" },
};

// ─── SERM ───
export const REPUTATION_TYPES: ReputationType[] = ["OWNED", "REVIEW_SITE", "SOCIAL", "NEWS", "FORUM", "DIRECTORY", "OTHER"];
export const REPUTATION_TYPE_LABEL: Record<ReputationType, string> = {
  OWNED: "Owned",
  REVIEW_SITE: "Review site",
  SOCIAL: "Social",
  NEWS: "News",
  FORUM: "Forum",
  DIRECTORY: "Directory",
  OTHER: "Other",
};

export const SENTIMENTS: Sentiment[] = ["POSITIVE", "NEUTRAL", "NEGATIVE"];
export const SENTIMENT_META: Record<Sentiment, { label: string; tone: Tone }> = {
  POSITIVE: { label: "Positive", tone: "success" },
  NEUTRAL: { label: "Neutral", tone: "muted" },
  NEGATIVE: { label: "Negative", tone: "danger" },
};

// ─── SMO ───
export const SOCIAL_PLATFORMS: SocialPlatform[] = ["INSTAGRAM", "FACEBOOK", "YOUTUBE", "LINKEDIN", "X_TWITTER", "OTHER"];
export const SOCIAL_PLATFORM_LABEL: Record<SocialPlatform, string> = {
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  YOUTUBE: "YouTube",
  LINKEDIN: "LinkedIn",
  X_TWITTER: "X (Twitter)",
  OTHER: "Other",
};

// ─── Compute helpers (pure, testable) ───
export function aeoBuckets(targets: { status: AeoStatus }[]) {
  return {
    total: targets.length,
    cited: targets.filter((t) => t.status === "CITED").length,
    inProgress: targets.filter((t) => t.status === "IN_PROGRESS").length,
    notPresent: targets.filter((t) => t.status === "NOT_PRESENT").length,
    lost: targets.filter((t) => t.status === "LOST").length,
  };
}

export function sentimentBreakdown(items: { sentiment: Sentiment }[]) {
  return {
    total: items.length,
    positive: items.filter((i) => i.sentiment === "POSITIVE").length,
    neutral: items.filter((i) => i.sentiment === "NEUTRAL").length,
    negative: items.filter((i) => i.sentiment === "NEGATIVE").length,
  };
}

export function totalFollowers(profiles: { followers: number | null }[]): number | null {
  const known = profiles.filter((p) => p.followers !== null);
  if (known.length === 0) return null;
  return known.reduce((sum, p) => sum + (p.followers ?? 0), 0);
}
