import { NextRequest, NextResponse } from "next/server";
import { checkClientAccess } from "@/lib/authz";
import { Can } from "@/lib/rbac";
import { isGoogleConfigured } from "@/lib/integrations/config";
import { buildAuthUrl } from "@/lib/integrations/google";
import { signState, SLUG_TO_PROVIDER } from "@/lib/integrations/state";

// GET /api/integrations/<provider>/connect?clientId=... → redirect to Google consent.
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider: slug } = await params;
  const clientId = req.nextUrl.searchParams.get("clientId") ?? "";
  const provider = SLUG_TO_PROVIDER[slug];
  const settingsUrl = new URL(`/c/${clientId}/settings`, req.nextUrl.origin);

  if (!provider) return NextResponse.redirect(new URL(`/c/${clientId}/settings?error=unknown_provider`, req.nextUrl.origin));

  const access = await checkClientAccess(clientId);
  if (!access || !Can.editClientConfig(access.user.role)) {
    return NextResponse.redirect(new URL("/login", req.nextUrl.origin));
  }
  if (!isGoogleConfigured()) {
    settingsUrl.searchParams.set("error", "not_configured");
    return NextResponse.redirect(settingsUrl);
  }

  const state = signState(clientId, provider);
  return NextResponse.redirect(buildAuthUrl(provider, state));
}
