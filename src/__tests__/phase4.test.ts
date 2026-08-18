/* Standalone assertions for Phase 4 integration internals (run with: npx tsx src/__tests__/phase4.test.ts) */
process.env.AUTH_SECRET ||= "test-secret-value-for-phase4";
process.env.GOOGLE_CLIENT_ID ||= "test-client-id.apps.googleusercontent.com";
process.env.GOOGLE_CLIENT_SECRET ||= "test-secret";
process.env.NEXTAUTH_URL ||= "http://localhost:3000";

import assert from "node:assert";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import { signState, verifyState } from "@/lib/integrations/state";
import { buildAuthUrl } from "@/lib/integrations/google";
import { isGoogleConfigured } from "@/lib/integrations/config";
import { mapGscTotals, mapGa4Totals } from "@/lib/integrations/sync";

let passed = 0;
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { console.error(`  ✗ ${name}\n    ${(e as Error).message}`); process.exitCode = 1; }
}

console.log("Token encryption (AES-256-GCM):");
check("round-trips a secret", () => {
  const enc = encryptSecret("ya29.super-secret-refresh-token");
  assert.notStrictEqual(enc, "ya29.super-secret-refresh-token", "ciphertext must differ from plaintext");
  assert.strictEqual(decryptSecret(enc), "ya29.super-secret-refresh-token");
});
check("produces different ciphertext each time (random IV)", () => {
  assert.notStrictEqual(encryptSecret("x"), encryptSecret("x"));
});
check("returns null on tampered ciphertext", () => {
  const enc = encryptSecret("hello");
  const tampered = enc.slice(0, -2) + (enc.endsWith("A") ? "B" : "A");
  assert.strictEqual(decryptSecret(tampered), null);
});
check("returns null on garbage/null input", () => {
  assert.strictEqual(decryptSecret("not-a-valid-payload"), null);
  assert.strictEqual(decryptSecret(null), null);
});

console.log("Signed OAuth state (CSRF):");
check("verifies a freshly signed state", () => {
  const s = signState("client_123", "GOOGLE_SEARCH_CONSOLE");
  const p = verifyState(s);
  assert.ok(p);
  assert.strictEqual(p!.clientId, "client_123");
  assert.strictEqual(p!.provider, "GOOGLE_SEARCH_CONSOLE");
});
check("rejects a tampered state signature", () => {
  const s = signState("client_123", "GA4");
  const [body] = s.split(".");
  assert.strictEqual(verifyState(`${body}.forgedsignature`), null);
});
check("rejects a swapped-body forgery", () => {
  const a = signState("client_A", "GA4");
  const b = signState("client_B", "GA4");
  const forged = `${a.split(".")[0]}.${b.split(".")[1]}`;
  assert.strictEqual(verifyState(forged), null);
});

console.log("OAuth URL construction (official endpoint, read-only scope):");
check("builds a correct Google consent URL", () => {
  const url = new URL(buildAuthUrl("GOOGLE_SEARCH_CONSOLE", "STATE123"));
  assert.strictEqual(url.origin + url.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.strictEqual(url.searchParams.get("scope"), "https://www.googleapis.com/auth/webmasters.readonly");
  assert.strictEqual(url.searchParams.get("access_type"), "offline");
  assert.strictEqual(url.searchParams.get("prompt"), "consent");
  assert.strictEqual(url.searchParams.get("state"), "STATE123");
  assert.strictEqual(url.searchParams.get("redirect_uri"), "http://localhost:3000/api/integrations/google/callback");
});
check("GA4 uses the analytics read-only scope", () => {
  const url = new URL(buildAuthUrl("GA4", "S"));
  assert.strictEqual(url.searchParams.get("scope"), "https://www.googleapis.com/auth/analytics.readonly");
});
check("isGoogleConfigured reflects env credentials", () => {
  assert.strictEqual(isGoogleConfigured(), true);
});

console.log("API response → metric mappers:");
check("maps Search Console totals (CTR fraction → percent)", () => {
  const m = mapGscTotals({ clicks: 265.0, impressions: 12500, ctr: 0.0212, position: 22.34 });
  assert.deepStrictEqual(m, [
    { metricKey: "organic_clicks", value: 265 },
    { metricKey: "search_impressions", value: 12500 },
    { metricKey: "ctr", value: 2.12 },
    { metricKey: "avg_position", value: 22.3 },
  ]);
});
check("maps GA4 organic totals", () => {
  const m = mapGa4Totals({ activeUsers: 560.7, sessions: 690.2 });
  assert.deepStrictEqual(m, [
    { metricKey: "organic_users", value: 561 },
    { metricKey: "organic_sessions", value: 690 },
  ]);
});

console.log(`\n${passed} checks passed${process.exitCode ? " (with failures above)" : ", all green"}.`);
