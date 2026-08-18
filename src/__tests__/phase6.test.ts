/* Assertions for Phase 6 pure helpers (run with: npx tsx src/__tests__/phase6.test.ts) */
import assert from "node:assert";
import { aeoBuckets, sentimentBreakdown, totalFollowers } from "@/lib/phase6";

let passed = 0;
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { console.error(`  ✗ ${name}\n    ${(e as Error).message}`); process.exitCode = 1; }
}

console.log("AEO buckets:");
check("counts each status", () => {
  const b = aeoBuckets([
    { status: "CITED" }, { status: "CITED" }, { status: "IN_PROGRESS" },
    { status: "NOT_PRESENT" }, { status: "LOST" },
  ]);
  assert.deepStrictEqual(b, { total: 5, cited: 2, inProgress: 1, notPresent: 1, lost: 1 });
});

console.log("Sentiment breakdown:");
check("splits positive/neutral/negative", () => {
  const s = sentimentBreakdown([
    { sentiment: "POSITIVE" }, { sentiment: "POSITIVE" }, { sentiment: "NEGATIVE" }, { sentiment: "NEUTRAL" },
  ]);
  assert.deepStrictEqual(s, { total: 4, positive: 2, neutral: 1, negative: 1 });
});

console.log("Total followers:");
check("sums known follower counts, ignores nulls", () => {
  assert.strictEqual(totalFollowers([{ followers: 1200 }, { followers: 800 }, { followers: null }]), 2000);
});
check("returns null when no counts are recorded (never fabricates a zero)", () => {
  assert.strictEqual(totalFollowers([{ followers: null }, { followers: null }]), null);
  assert.strictEqual(totalFollowers([]), null);
});

console.log(`\n${passed} checks passed${process.exitCode ? " (with failures above)" : ", all green"}.`);
