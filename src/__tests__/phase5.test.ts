/* Assertions for Phase 5 lead analytics (run with: npx tsx src/__tests__/phase5.test.ts) */
import assert from "node:assert";
import { computeLeadStats } from "@/lib/leads";
import type { LeadStatus, LeadSource } from "@prisma/client";

let passed = 0;
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { console.error(`  ✗ ${name}\n    ${(e as Error).message}`); process.exitCode = 1; }
}

const lead = (status: LeadStatus, source: LeadSource = "ORGANIC_SEARCH") => ({ status, source });

console.log("Lead analytics:");

check("empty set yields null rates, zero counts", () => {
  const s = computeLeadStats([]);
  assert.strictEqual(s.total, 0);
  assert.strictEqual(s.qualificationRate, null);
  assert.strictEqual(s.conversionRate, null);
});

check("qualification & conversion rates exclude invalid leads", () => {
  const s = computeLeadStats([
    lead("NEW"),
    lead("QUALIFIED"),
    lead("CONVERTED"),
    lead("COUNSELLING_SCHEDULED"),
    lead("INVALID"),
  ]);
  assert.strictEqual(s.total, 5);
  assert.strictEqual(s.invalid, 1);
  assert.strictEqual(s.valid, 4);
  // qualified-or-beyond: QUALIFIED, CONVERTED, COUNSELLING_SCHEDULED = 3
  assert.strictEqual(s.qualified, 3);
  assert.strictEqual(s.converted, 1);
  assert.strictEqual(s.qualificationRate, 3 / 4);
  assert.strictEqual(s.conversionRate, 1 / 4);
});

check("organic attribution counts only unpaid sources", () => {
  const s = computeLeadStats([
    lead("QUALIFIED", "ORGANIC_SEARCH"),
    lead("NEW", "GOOGLE_MAPS"),
    lead("CONVERTED", "PAID_SEARCH"),
    lead("NEW", "PAID_SOCIAL"),
    lead("QUALIFIED", "REFERRAL"),
  ]);
  // organic sources: ORGANIC_SEARCH, GOOGLE_MAPS, REFERRAL = 3 (paid excluded)
  assert.strictEqual(s.organic, 3);
  assert.strictEqual(s.organicQualified, 2);
});

check("source breakdown only lists sources with leads", () => {
  const s = computeLeadStats([lead("NEW", "INSTAGRAM"), lead("NEW", "INSTAGRAM"), lead("QUALIFIED", "DIRECT")]);
  const insta = s.bySource.find((x) => x.source === "INSTAGRAM");
  assert.ok(insta && insta.count === 2 && insta.qualified === 0);
  assert.strictEqual(s.bySource.some((x) => x.source === "YOUTUBE"), false);
});

console.log(`\n${passed} checks passed${process.exitCode ? " (with failures above)" : ", all green"}.`);
