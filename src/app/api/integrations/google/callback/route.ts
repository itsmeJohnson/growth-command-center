import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can } from "@/lib/rbac";
import { exchangeCodeForTokens } from "@/lib/integrations/google";
import { encryptSecret } from "@/lib/crypto";
import { verifyState } from "@/lib/integrations/state";

// GET /api/integrations/google/callback?code=...&state=... — OAuth redirect target.
export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  const payload = state ? verifyState(state) : null;
  if (!payload) return NextResponse.redirect(new URL("/", url.origin));

  const settings = new URL(`/c/${payload.clientId}/settings`, url.origin);

  // User denied consent, or Google returned an error.
  if (oauthError || !code) {
    settings.searchParams.set("error", oauthError ?? "oauth_failed");
    return NextResponse.redirect(settings);
  }

  // Re-verify the acting user still has access (state alone is not authorisation).
  const access = await checkClientAccess(payload.clientId);
  if (!access || !Can.editClientConfig(access.user.role)) {
    return NextResponse.redirect(new URL("/login", url.origin));
  }

  try {
    const tokens = await exchangeCodeForTokens(code);
    const integration = await prisma.integration.upsert({
      where: { clientId_provider: { clientId: payload.clientId, provider: payload.provider } },
      create: { clientId: payload.clientId, provider: payload.provider, status: "CONNECTED" },
      update: { status: "CONNECTED", lastError: null },
    });
    await prisma.integrationAccount.upsert({
      where: { integrationId: integration.id },
      create: {
        integrationId: integration.id,
        accessToken: encryptSecret(tokens.accessToken),
        refreshToken: tokens.refreshToken ? encryptSecret(tokens.refreshToken) : null,
        scope: tokens.scope,
        expiresAt: tokens.expiresAt,
      },
      update: {
        accessToken: encryptSecret(tokens.accessToken),
        ...(tokens.refreshToken ? { refreshToken: encryptSecret(tokens.refreshToken) } : {}),
        scope: tokens.scope,
        expiresAt: tokens.expiresAt,
      },
    });

    await logActivity({
      organizationId: access.user.organizationId,
      userId: access.user.id,
      clientId: payload.clientId,
      action: "integration.connect",
      entityType: "Integration",
      entityId: integration.id,
      meta: { provider: payload.provider },
    });

    settings.searchParams.set("connected", payload.provider);
    return NextResponse.redirect(settings);
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 120) : "connect_failed";
    settings.searchParams.set("error", "connect_failed");
    // Record the failure without leaking token details.
    await prisma.integration.upsert({
      where: { clientId_provider: { clientId: payload.clientId, provider: payload.provider } },
      create: { clientId: payload.clientId, provider: payload.provider, status: "ERROR", lastError: message },
      update: { status: "ERROR", lastError: message },
    });
    return NextResponse.redirect(settings);
  }
}
