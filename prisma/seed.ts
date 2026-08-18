import { PrismaClient, type ServiceType } from "@prisma/client";
import bcrypt from "bcryptjs";
import { BASELINE_METRIC_KEYS } from "../src/lib/metrics";

const prisma = new PrismaClient();

// Dev credentials — change immediately in any real deployment.
const SUPER_ADMIN_EMAIL = "johnsondev02@gmail.com";
const SUPER_ADMIN_PASSWORD = "ChangeMe123!";
const CLIENT_ADMIN_EMAIL = "admin@mindcreed.demo";
const CLIENT_ADMIN_PASSWORD = "ClientDemo123!";

async function main() {
  console.log("Seeding…");

  const org = await prisma.organization.upsert({
    where: { slug: "johnson-softwares" },
    update: {},
    create: { name: "Johnson Softwares", slug: "johnson-softwares" },
  });

  // ─── Packages (spec §17) ───
  const FOUNDATION_SERVICES: ServiceType[] = ["SEO", "AEO", "GEO", "LOCAL_SEO", "CONTENT", "CRO"];
  const GROWTH_SERVICES: ServiceType[] = [...FOUNDATION_SERVICES, "SERM", "SMO"];
  const SCALE_SERVICES: ServiceType[] = [...GROWTH_SERVICES, "YOUTUBE"];

  const packages = [
    {
      tier: "FOUNDATION" as const,
      name: "Foundation",
      priceInr: 30000,
      description: "Core organic growth foundations.",
      isRecommended: false,
      contentLimit: 4,
      videoLimit: 0,
      includedServices: FOUNDATION_SERVICES,
      features: ["Analytics & keyword tracking", "Basic CRO", "Technical SEO", "Monthly report"],
      sortOrder: 1,
    },
    {
      tier: "GROWTH" as const,
      name: "Growth",
      priceInr: 50000,
      description: "Everything in Foundation, plus reputation, social and authority building.",
      isRecommended: true,
      contentLimit: 8,
      videoLimit: 0,
      includedServices: GROWTH_SERVICES,
      features: ["Advanced SEO / AEO / GEO", "SERM + SMO", "Social strategy", "Advanced reporting"],
      sortOrder: 2,
    },
    {
      tier: "SCALE" as const,
      name: "Scale",
      priceInr: 75000,
      description: "Everything in Growth, plus video, digital PR and competitor intelligence.",
      isRecommended: false,
      contentLimit: 16,
      videoLimit: 8,
      includedServices: SCALE_SERVICES,
      features: ["Advanced technical SEO", "4–8 short-form videos/month", "2 YouTube videos/month", "Digital PR & competitor intelligence"],
      sortOrder: 3,
    },
  ];

  for (const p of packages) {
    await prisma.package.upsert({
      where: { organizationId_tier: { organizationId: org.id, tier: p.tier } },
      update: { ...p, organizationId: org.id },
      create: { ...p, organizationId: org.id },
    });
  }

  // ─── Super admin ───
  await prisma.user.upsert({
    where: { email: SUPER_ADMIN_EMAIL },
    update: {},
    create: {
      organizationId: org.id,
      name: "Johnson (Super Admin)",
      email: SUPER_ADMIN_EMAIL,
      passwordHash: await bcrypt.hash(SUPER_ADMIN_PASSWORD, 10),
      role: "SUPER_ADMIN",
    },
  });

  // ─── MindCreed DEMO client (spec §30) ───
  const growth = await prisma.package.findUniqueOrThrow({
    where: { organizationId_tier: { organizationId: org.id, tier: "GROWTH" } },
  });

  // Reset the demo client for idempotent re-seeding.
  const existing = await prisma.client.findFirst({ where: { organizationId: org.id, slug: "mindcreed" } });
  if (existing) await prisma.client.delete({ where: { id: existing.id } });

  const mindcreed = await prisma.client.create({
    data: {
      organizationId: org.id,
      name: "MindCreed",
      slug: "mindcreed",
      website: "https://mindcreed.example",
      industry: "Education / Admissions Consultancy",
      status: "ONBOARDING",
      isDemo: true,
      primaryContact: "MindCreed Admissions Team",
      contactEmail: CLIENT_ADMIN_EMAIL,
      locations: ["Bangalore", "Karnataka"],
      focusAreas: ["MBBS admissions", "Engineering admissions", "Management quota guidance", "NRI quota guidance", "Counselling", "College selection"],
      goals: "Grow qualified admission enquiries from organic search across medical and engineering programmes.",
      onboardedAt: new Date(),
      services: {
        create: growth.includedServices.map((type) => ({ type, isEnabled: true, isAddOn: false })),
      },
      clientPackage: {
        create: {
          packageId: growth.id,
          priceInr: growth.priceInr,
          contentLimit: growth.contentLimit,
          videoLimit: growth.videoLimit,
        },
      },
      conversions: {
        create: [
          { name: "Phone click", isPrimary: true },
          { name: "WhatsApp click", isPrimary: true },
          { name: "Form submission", isPrimary: true },
          { name: "Booking", isPrimary: false },
          { name: "Counselling", isPrimary: false },
          { name: "Admission", isPrimary: false },
        ],
      },
    },
  });

  // Baseline shell — all metrics "Awaiting Google integration" (no invented numbers, spec §30/§45).
  const baseline = await prisma.baseline.create({
    data: {
      clientId: mindcreed.id,
      baselineDate: new Date(),
      isLocked: false,
      notes: "DEMO baseline. Values awaiting Google Search Console / Analytics connection.",
      metrics: {
        create: BASELINE_METRIC_KEYS.map((metricKey) => ({
          metricKey,
          value: null,
          isAvailable: false,
          source: "MANUAL" as const,
        })),
      },
    },
  });

  // 90-day roadmap (spec §41)
  await prisma.roadmap.create({
    data: {
      clientId: mindcreed.id,
      title: "First 90 Days",
      items: {
        create: [
          {
            monthIndex: 1,
            title: "Month 1 — Foundation",
            objective: "Audit, tracking, technical fixes, keyword research, architecture, baseline.",
            deliverables: ["Technical audit", "Analytics & Search Console setup", "Baseline recorded", "Keyword research"],
            status: "ACTIVE",
            completionPct: 40,
            expectedOutcome: "Clean tracking and a locked baseline to measure against.",
          },
          {
            monthIndex: 2,
            title: "Month 2 — Build",
            objective: "Landing pages, content, internal linking, AEO, Local SEO, CRO.",
            deliverables: ["MBBS admissions landing page", "College guide content", "Local SEO setup"],
            status: "PLANNED",
            completionPct: 0,
          },
          {
            monthIndex: 3,
            title: "Month 3 — Optimize",
            objective: "Performance analysis, keyword improvements, content updates, conversion optimisation.",
            deliverables: ["Performance review", "Content refresh", "Next-quarter plan"],
            status: "PLANNED",
            completionPct: 0,
          },
        ],
      },
    },
  });

  // Client-admin login for MindCreed
  const clientAdmin = await prisma.user.upsert({
    where: { email: CLIENT_ADMIN_EMAIL },
    update: {},
    create: {
      organizationId: org.id,
      name: "MindCreed Admin",
      email: CLIENT_ADMIN_EMAIL,
      passwordHash: await bcrypt.hash(CLIENT_ADMIN_PASSWORD, 10),
      role: "CLIENT_ADMIN",
    },
  });
  await prisma.clientUser.upsert({
    where: { clientId_userId: { clientId: mindcreed.id, userId: clientAdmin.id } },
    update: {},
    create: { clientId: mindcreed.id, userId: clientAdmin.id, role: "CLIENT_ADMIN" },
  });

  // Client-visible work log (activity, not performance metrics) — illustrates "What did we do?"
  await prisma.clientUpdate.createMany({
    data: [
      { clientId: mindcreed.id, title: "Technical SEO audit completed", body: "Full crawl and technical review of the website finished; fixes queued.", isClientVisible: true },
      { clientId: mindcreed.id, title: "Analytics & Search Console setup started", body: "Connecting Google Search Console and Analytics to power live dashboards.", isClientVisible: true },
      { clientId: mindcreed.id, title: "Keyword research underway", body: "Building the priority keyword set across MBBS and engineering admissions.", isClientVisible: true },
    ],
  });

  // Integration rows (all not-connected) so Settings shows honest status.
  await prisma.integration.createMany({
    data: [
      { clientId: mindcreed.id, provider: "GOOGLE_SEARCH_CONSOLE", status: "NOT_CONNECTED" },
      { clientId: mindcreed.id, provider: "GA4", status: "NOT_CONNECTED" },
      { clientId: mindcreed.id, provider: "GOOGLE_BUSINESS_PROFILE", status: "NOT_CONNECTED" },
    ],
  });

  await prisma.activityLog.create({
    data: { organizationId: org.id, clientId: mindcreed.id, action: "client.create", entityType: "Client", entityId: mindcreed.id, meta: { seed: true } },
  });

  console.log("\n✅ Seed complete.");
  console.log("Baseline id:", baseline.id);
  console.log("\n── Login credentials (dev only) ──");
  console.log(`Super Admin : ${SUPER_ADMIN_EMAIL} / ${SUPER_ADMIN_PASSWORD}`);
  console.log(`Client Admin: ${CLIENT_ADMIN_EMAIL} / ${CLIENT_ADMIN_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
