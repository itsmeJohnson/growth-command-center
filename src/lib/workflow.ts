import type { TaskStatus, TaskPriority, ContentStatus, ContentType } from "@prisma/client";

type Tone = "neutral" | "success" | "danger" | "warning" | "info" | "muted";

// ─── Tasks (spec §13) ───
export const TASK_STATUSES: TaskStatus[] = [
  "BACKLOG",
  "PLANNED",
  "IN_PROGRESS",
  "WAITING_FOR_CLIENT",
  "REVIEW",
  "COMPLETED",
  "BLOCKED",
  "CANCELLED",
];

export const TASK_STATUS_META: Record<TaskStatus, { label: string; tone: Tone }> = {
  BACKLOG: { label: "Backlog", tone: "muted" },
  PLANNED: { label: "Planned", tone: "neutral" },
  IN_PROGRESS: { label: "In Progress", tone: "info" },
  WAITING_FOR_CLIENT: { label: "Waiting for Client", tone: "warning" },
  REVIEW: { label: "Review", tone: "info" },
  COMPLETED: { label: "Completed", tone: "success" },
  BLOCKED: { label: "Blocked", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "muted" },
};

/** Columns shown on the Kanban board, in order (Cancelled folded into a filter, not a column). */
export const TASK_BOARD_COLUMNS: TaskStatus[] = [
  "BACKLOG",
  "PLANNED",
  "IN_PROGRESS",
  "WAITING_FOR_CLIENT",
  "REVIEW",
  "COMPLETED",
];

export const TASK_PRIORITIES: TaskPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
export const TASK_PRIORITY_META: Record<TaskPriority, { label: string; tone: Tone }> = {
  LOW: { label: "Low", tone: "muted" },
  MEDIUM: { label: "Medium", tone: "neutral" },
  HIGH: { label: "High", tone: "warning" },
  URGENT: { label: "Urgent", tone: "danger" },
};

// ─── Content (spec §12) ───
export const CONTENT_STATUSES: ContentStatus[] = [
  "IDEA",
  "PLANNED",
  "BRIEF",
  "WRITING",
  "REVIEW",
  "CLIENT_APPROVAL",
  "APPROVED",
  "PUBLISHED",
  "UPDATING",
  "ARCHIVED",
];

export const CONTENT_STATUS_META: Record<ContentStatus, { label: string; tone: Tone }> = {
  IDEA: { label: "Idea", tone: "muted" },
  PLANNED: { label: "Planned", tone: "neutral" },
  BRIEF: { label: "Brief", tone: "neutral" },
  WRITING: { label: "Writing", tone: "info" },
  REVIEW: { label: "Review", tone: "info" },
  CLIENT_APPROVAL: { label: "Client Approval", tone: "warning" },
  APPROVED: { label: "Approved", tone: "success" },
  PUBLISHED: { label: "Published", tone: "success" },
  UPDATING: { label: "Updating", tone: "info" },
  ARCHIVED: { label: "Archived", tone: "muted" },
};

export const CONTENT_BOARD_COLUMNS: ContentStatus[] = [
  "IDEA",
  "PLANNED",
  "BRIEF",
  "WRITING",
  "REVIEW",
  "CLIENT_APPROVAL",
  "APPROVED",
  "PUBLISHED",
];

export const CONTENT_TYPES: ContentType[] = [
  "BLOG",
  "LANDING_PAGE",
  "COLLEGE_GUIDE",
  "COMPARISON",
  "FAQ",
  "CASE_STUDY",
  "SOCIAL_POST",
  "VIDEO",
  "YOUTUBE",
  "REEL",
  "GBP_POST",
];

export const CONTENT_TYPE_LABEL: Record<ContentType, string> = {
  BLOG: "Blog",
  LANDING_PAGE: "Landing page",
  COLLEGE_GUIDE: "College guide",
  COMPARISON: "Comparison",
  FAQ: "FAQ",
  CASE_STUDY: "Case study",
  SOCIAL_POST: "Social post",
  VIDEO: "Video",
  YOUTUBE: "YouTube",
  REEL: "Reel",
  GBP_POST: "Google Business post",
};

/** Which content types count against the monthly content allowance (spec §18). Videos/social tracked separately. */
export const BILLABLE_CONTENT_TYPES: ContentType[] = [
  "BLOG",
  "LANDING_PAGE",
  "COLLEGE_GUIDE",
  "COMPARISON",
  "FAQ",
  "CASE_STUDY",
  "GBP_POST",
];

/** Billing period key (YYYY-MM) for a date — used to group content usage per month. */
export function billingPeriodKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
