import { prisma } from "@/lib/prisma";
import { BILLABLE_CONTENT_TYPES, billingPeriodKey } from "@/lib/workflow";
import type { ContentStatus } from "@prisma/client";

// A content asset "counts" against the monthly allowance once it's committed to production.
const COMMITTED_STATUSES: ContentStatus[] = ["BRIEF", "WRITING", "REVIEW", "CLIENT_APPROVAL", "APPROVED", "PUBLISHED", "UPDATING"];

export interface ContentUsage {
  period: string; // YYYY-MM
  used: number;
  limit: number; // effective limit (override wins)
  atLimit: boolean;
  overLimit: boolean;
}

/** Monthly content-asset usage vs the package allowance for the current billing period (spec §18). */
export async function getContentUsage(clientId: string, period = billingPeriodKey()): Promise<ContentUsage> {
  const [pkg, items] = await Promise.all([
    prisma.clientPackage.findUnique({ where: { clientId }, select: { contentLimit: true, limitOverride: true } }),
    prisma.contentItem.findMany({
      where: { clientId, billingPeriod: period, type: { in: BILLABLE_CONTENT_TYPES }, status: { in: COMMITTED_STATUSES } },
      select: { id: true },
    }),
  ]);
  const limit = pkg?.limitOverride ?? pkg?.contentLimit ?? 0;
  const used = items.length;
  return { period, used, limit, atLimit: used >= limit && limit > 0, overLimit: used > limit && limit > 0 };
}
