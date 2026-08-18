"use server";

import { checkClientAccess, logActivity } from "@/lib/authz";
import { buildInsights } from "@/lib/insights";

export type NarrativeState = { error?: string; notConfigured?: boolean; narrative?: string };

/**
 * Optional AI narrative (spec §25). It is grounded ONLY on the evidence bundle derived from real
 * data — the model is instructed never to introduce numbers not present in that bundle. Gated behind
 * ANTHROPIC_API_KEY; when unset the UI shows a "not configured" state (never a fabricated narrative).
 */
export async function generateAiNarrativeAction(clientId: string): Promise<NarrativeState> {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return { notConfigured: true };

  const { evidenceText, hasData } = await buildInsights(clientId);
  if (!hasData) return { narrative: "Not enough data yet to generate an analysis." };

  const system =
    "You are an analyst writing a short, plain-language summary for a business owner who is not an SEO expert. " +
    "You may ONLY reference the data points provided. Never invent, estimate, or introduce any number that is not in the data. " +
    "If the data is insufficient for a claim, say so. Keep it to 3-4 short sentences. Do not use jargon.";

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5",
        max_tokens: 400,
        system,
        messages: [
          {
            role: "user",
            content: `Here are the only data points you may use:\n${evidenceText}\n\nWrite the summary now, referencing only these figures.`,
          },
        ],
      }),
    });
    if (!res.ok) return { error: `AI request failed (${res.status}).` };
    const json = await res.json();
    const narrative = json?.content?.[0]?.text?.trim();
    if (!narrative) return { error: "AI returned an empty response." };

    await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "insights.ai_narrative" });
    return { narrative };
  } catch (err) {
    return { error: err instanceof Error ? err.message.slice(0, 160) : "AI request failed." };
  }
}
