import crypto from "node:crypto";
import type { IntegrationProvider } from "@prisma/client";

// Signed OAuth `state` for CSRF protection (spec §34). The state is HMAC-signed with the app
// secret so a callback cannot be forged or replayed across clients.

interface StatePayload {
  clientId: string;
  provider: IntegrationProvider;
  nonce: string;
  ts: number;
}

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET required to sign OAuth state.");
  return s;
}

export function signState(clientId: string, provider: IntegrationProvider): string {
  const payload: StatePayload = { clientId, provider, nonce: crypto.randomBytes(8).toString("hex"), ts: Date.now() };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyState(state: string): StatePayload | null {
  try {
    const [body, sig] = state.split(".");
    if (!body || !sig) return null;
    const expected = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
    // constant-time comparison
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as StatePayload;
    // 10-minute validity window
    if (Date.now() - payload.ts > 10 * 60 * 1000) return null;
    return payload;
  } catch {
    return null;
  }
}

// Map URL slugs ↔ providers.
export const SLUG_TO_PROVIDER: Record<string, IntegrationProvider> = {
  "search-console": "GOOGLE_SEARCH_CONSOLE",
  ga4: "GA4",
  "business-profile": "GOOGLE_BUSINESS_PROFILE",
};
