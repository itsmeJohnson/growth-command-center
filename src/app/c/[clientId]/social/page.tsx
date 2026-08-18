import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { totalFollowers, SOCIAL_PLATFORM_LABEL } from "@/lib/phase6";
import { CONTENT_TYPE_LABEL, billingPeriodKey } from "@/lib/workflow";
import { SocialManager, type SocialDTO } from "@/components/social-manager";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { formatNumber } from "@/lib/utils";
import { Share2 } from "lucide-react";
import { format } from "date-fns";
import type { ContentType } from "@prisma/client";

const SOCIAL_CONTENT_TYPES: ContentType[] = ["SOCIAL_POST", "REEL", "VIDEO", "YOUTUBE", "GBP_POST"];

export default async function SocialPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client } = await requireClientAccess(clientId);

  const [profiles, socialContent] = await Promise.all([
    prisma.socialProfile.findMany({ where: { clientId }, orderBy: { platform: "asc" } }),
    prisma.contentItem.findMany({
      where: { clientId, type: { in: SOCIAL_CONTENT_TYPES }, status: "PUBLISHED" },
      orderBy: { publishDate: "desc" },
      take: 12,
    }),
  ]);

  const total = totalFollowers(profiles);
  const thisMonth = socialContent.filter((c) => c.billingPeriod === billingPeriodKey()).length;

  const dtos: SocialDTO[] = profiles.map((p) => ({
    id: p.id, platform: p.platform, handle: p.handle, url: p.url,
    followers: p.followers, followersAsOf: p.followersAsOf ? p.followersAsOf.toISOString().slice(0, 10) : null, notes: p.notes,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><Share2 className="h-5 w-5 text-accent" /> Social</h1>
        <p className="text-sm text-muted-foreground">Social presence and published content for {client.name}.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Connected profiles</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{profiles.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Total followers (recorded)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{total !== null ? formatNumber(total) : "—"}</p>
          {total === null && <p className="text-xs text-muted-foreground">Add follower counts</p>}
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Published this month</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{thisMonth}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Published (recent)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{socialContent.length}</p>
        </Card>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Profiles</h2>
        <SocialManager clientId={clientId} profiles={dtos} canManage={Can.createTasks(user.role)} />
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Recently published social content</h2>
        {socialContent.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">No published social content yet. Create it in the Content module.</Card>
        ) : (
          <Card className="divide-y divide-border">
            {socialContent.map((c) => (
              <div key={c.id} className="flex items-center justify-between px-5 py-3">
                <div className="flex items-center gap-2">
                  <Badge tone="muted">{CONTENT_TYPE_LABEL[c.type]}</Badge>
                  <span className="text-sm font-medium">{c.title}</span>
                </div>
                {c.publishDate && <span className="text-xs text-muted-foreground">{format(c.publishDate, "d MMM yyyy")}</span>}
              </div>
            ))}
          </Card>
        )}
      </div>
    </div>
  );
}
