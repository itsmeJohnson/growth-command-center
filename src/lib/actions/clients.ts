"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireUser, logActivity } from "@/lib/authz";
import { Can, ADDON_SERVICES } from "@/lib/rbac";
import { BASELINE_METRIC_KEYS } from "@/lib/metrics";
import type { ServiceType, PackageTier } from "@prisma/client";

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

const createClientSchema = z.object({
  name: z.string().min(2, "Client name is required"),
  website: z.string().url().optional().or(z.literal("")),
  industry: z.string().optional(),
  primaryContact: z.string().optional(),
  contactEmail: z.string().email("Valid contact email required"),
  contactPhone: z.string().optional(),
  locations: z.string().optional(),
  goals: z.string().optional(),
  packageTier: z.enum(["FOUNDATION", "GROWTH", "SCALE"]),
  services: z.array(z.string()).default([]),
  isDemo: z.boolean().default(false),
  adminName: z.string().min(2, "Client admin name is required"),
  adminEmail: z.string().email("Valid admin login email required"),
  adminPassword: z.string().min(8, "Password must be at least 8 characters"),
});

export type CreateClientState = { error?: string; fieldErrors?: Record<string, string> };

export async function createClientAction(
  _prev: CreateClientState,
  formData: FormData,
): Promise<CreateClientState> {
  const user = await requireUser();
  if (!Can.createClient(user.role)) return { error: "You do not have permission to create clients." };

  const parsed = createClientSchema.safeParse({
    name: formData.get("name"),
    website: formData.get("website") ?? "",
    industry: formData.get("industry") ?? undefined,
    primaryContact: formData.get("primaryContact") ?? undefined,
    contactEmail: formData.get("contactEmail"),
    contactPhone: formData.get("contactPhone") ?? undefined,
    locations: formData.get("locations") ?? undefined,
    goals: formData.get("goals") ?? undefined,
    packageTier: formData.get("packageTier"),
    services: formData.getAll("services").map(String),
    isDemo: formData.get("isDemo") === "on",
    adminName: formData.get("adminName"),
    adminEmail: formData.get("adminEmail"),
    adminPassword: formData.get("adminPassword"),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }
  const data = parsed.data;

  // Unique email guard for the client-admin login.
  const existingUser = await prisma.user.findUnique({ where: { email: data.adminEmail.toLowerCase() } });
  if (existingUser) return { error: "A user with that admin login email already exists.", fieldErrors: { adminEmail: "Email already in use" } };

  const pkg = await prisma.package.findUnique({
    where: { organizationId_tier: { organizationId: user.organizationId, tier: data.packageTier as PackageTier } },
  });
  if (!pkg) return { error: "Selected package is not configured for your organisation." };

  // Determine unique slug within the org.
  const base = slugify(data.name) || "client";
  let slug = base;
  for (let i = 2; await prisma.client.findFirst({ where: { organizationId: user.organizationId, slug } }); i++) {
    slug = `${base}-${i}`;
  }

  const locations = (data.locations ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  // Services: union of chosen services and package's included services.
  const chosen = new Set<ServiceType>(data.services as ServiceType[]);
  for (const s of pkg.includedServices) chosen.add(s);

  const passwordHash = await bcrypt.hash(data.adminPassword, 10);

  const client = await prisma.$transaction(async (tx) => {
    const c = await tx.client.create({
      data: {
        organizationId: user.organizationId,
        name: data.name,
        slug,
        website: data.website || null,
        industry: data.industry || null,
        primaryContact: data.primaryContact || null,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone || null,
        locations,
        goals: data.goals || null,
        isDemo: data.isDemo,
        status: "ONBOARDING",
        onboardedAt: new Date(),
      },
    });

    // Services
    await tx.clientService.createMany({
      data: Array.from(chosen).map((type) => ({
        clientId: c.id,
        type,
        isEnabled: true,
        isAddOn: ADDON_SERVICES.includes(type),
      })),
    });

    // Package (snapshot price + limits at assignment time)
    await tx.clientPackage.create({
      data: {
        clientId: c.id,
        packageId: pkg.id,
        priceInr: pkg.priceInr,
        contentLimit: pkg.contentLimit,
        videoLimit: pkg.videoLimit,
      },
    });

    // Immutable baseline shell — every metric starts "not available" (spec §9, §45: never fake data).
    const baseline = await tx.baseline.create({
      data: { clientId: c.id, baselineDate: new Date(), isLocked: false, notes: "Baseline created at onboarding. Record values before locking." },
    });
    await tx.baselineMetric.createMany({
      data: BASELINE_METRIC_KEYS.map((metricKey) => ({
        baselineId: baseline.id,
        metricKey,
        value: null,
        isAvailable: false,
        source: "MANUAL" as const,
      })),
    });

    // Default 90-day roadmap (spec §41).
    const roadmap = await tx.roadmap.create({ data: { clientId: c.id, title: "First 90 Days" } });
    await tx.roadmapItem.createMany({
      data: [
        {
          roadmapId: roadmap.id,
          monthIndex: 1,
          title: "Month 1 — Foundation",
          objective: "Audit, tracking, technical fixes, keyword research, architecture, baseline.",
          deliverables: ["Technical audit", "Analytics & Search Console setup", "Baseline recorded", "Keyword research"],
        },
        {
          roadmapId: roadmap.id,
          monthIndex: 2,
          title: "Month 2 — Build",
          objective: "Landing pages, content, internal linking, AEO, Local SEO, CRO.",
          deliverables: ["Priority landing pages", "Content production", "Local SEO setup"],
        },
        {
          roadmapId: roadmap.id,
          monthIndex: 3,
          title: "Month 3 — Optimize",
          objective: "Performance analysis, keyword improvements, content updates, conversion optimisation.",
          deliverables: ["Performance review", "Content refresh", "Next-quarter plan"],
        },
      ],
    });

    // Client-admin user + membership
    const admin = await tx.user.create({
      data: {
        organizationId: user.organizationId,
        name: data.adminName,
        email: data.adminEmail.toLowerCase(),
        passwordHash,
        role: "CLIENT_ADMIN",
      },
    });
    await tx.clientUser.create({ data: { clientId: c.id, userId: admin.id, role: "CLIENT_ADMIN" } });

    // Default conversion definitions (spec §20).
    await tx.conversionDefinition.createMany({
      data: [
        { clientId: c.id, name: "Phone click", isPrimary: true },
        { clientId: c.id, name: "WhatsApp click", isPrimary: true },
        { clientId: c.id, name: "Form submission", isPrimary: true },
        { clientId: c.id, name: "Booking", isPrimary: false },
        { clientId: c.id, name: "Counselling", isPrimary: false },
        { clientId: c.id, name: "Admission", isPrimary: false },
      ],
    });

    return c;
  });

  await logActivity({
    organizationId: user.organizationId,
    userId: user.id,
    clientId: client.id,
    action: "client.create",
    entityType: "Client",
    entityId: client.id,
    meta: { name: client.name, package: data.packageTier },
  });

  revalidatePath("/admin");
  redirect(`/admin/clients/${client.id}`);
}
