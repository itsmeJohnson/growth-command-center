import type { Keyword } from "@prisma/client";

export interface KeywordBuckets {
  total: number;
  top3: number;
  top10: number;
  top20: number;
  top50: number;
  notRanking: number;
  movedUp: number;
  movedDown: number;
  newlyRanking: number;
  dropped: number;
  quickWins: number; // positions 11–20 — close to page one
}

const inRange = (p: number | null, max: number) => p !== null && p <= max;

/** Compute the summary buckets shown at the top of the keywords module (spec §11). */
export function computeBuckets(keywords: Keyword[]): KeywordBuckets {
  const b: KeywordBuckets = {
    total: keywords.length,
    top3: 0, top10: 0, top20: 0, top50: 0, notRanking: 0,
    movedUp: 0, movedDown: 0, newlyRanking: 0, dropped: 0, quickWins: 0,
  };
  for (const k of keywords) {
    const cur = k.currentPosition;
    const prev = k.previousPosition;
    if (cur === null) b.notRanking += 1;
    if (inRange(cur, 3)) b.top3 += 1;
    if (inRange(cur, 10)) b.top10 += 1;
    if (inRange(cur, 20)) b.top20 += 1;
    if (inRange(cur, 50)) b.top50 += 1;
    if (cur !== null && cur >= 11 && cur <= 20) b.quickWins += 1;

    if (cur !== null && prev !== null) {
      if (cur < prev) b.movedUp += 1;
      else if (cur > prev) b.movedDown += 1;
    } else if (cur !== null && prev === null) {
      b.newlyRanking += 1;
    } else if (cur === null && prev !== null) {
      b.dropped += 1;
    }
  }
  return b;
}

/** Movement of a single keyword: positive = improved (moved up toward #1). */
export function movement(k: Keyword): number | null {
  if (k.currentPosition === null || k.previousPosition === null) return null;
  return k.previousPosition - k.currentPosition; // prev 20 → cur 12 = +8 (improved)
}
