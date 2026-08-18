/* DB-backed tenant-isolation test (run with: npx tsx src/__tests__/isolation.test.ts)
   Verifies the core access-scoping function against real data across clients and organisations. */
process.env.AUTH_SECRET ||= "test-secret-value";
import assert from "node:assert";
import { prisma } from "@/lib/prisma";
import { accessibleClientIds, type SessionUser } from "@/lib/authz";

let passed = 0;
async function check(name: string, fn: () => Promise<void>) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { console.error(`  ✗ ${name}\n    ${(e as Error).message}`); process.exitCode = 1; }
}

const HASH = "$2a$10$0000000000000000000000000000000000000000000000000000";

async function main() {
  console.log("Tenant isolation:");

  // Two organisations, each with its own client + client-admin user.
  const orgA = await prisma.organization.create({ data: { name: "ISO Org A", slug: `iso-a-${Date.now()}` } });
  const orgB = await prisma.organization.create({ data: { name: "ISO Org B", slug: `iso-b-${Date.now()}` } });

  const clientA1 = await prisma.client.create({ data: { organizationId: orgA.id, name: "A1", slug: "a1" } });
  const clientA2 = await prisma.client.create({ data: { organizationId: orgA.id, name: "A2", slug: "a2" } });
  const clientB1 = await prisma.client.create({ data: { organizationId: orgB.id, name: "B1", slug: "b1" } });

  const superA = await prisma.user.create({ data: { organizationId: orgA.id, name: "Super A", email: `supera-${Date.now()}@t.io`, passwordHash: HASH, role: "SUPER_ADMIN" } });
  const adminA1 = await prisma.user.create({ data: { organizationId: orgA.id, name: "Admin A1", email: `a1admin-${Date.now()}@t.io`, passwordHash: HASH, role: "CLIENT_ADMIN" } });
  const superB = await prisma.user.create({ data: { organizationId: orgB.id, name: "Super B", email: `superb-${Date.now()}@t.io`, passwordHash: HASH, role: "SUPER_ADMIN" } });

  await prisma.clientUser.create({ data: { clientId: clientA1.id, userId: adminA1.id, role: "CLIENT_ADMIN" } });

  const asUser = (u: { id: string; organizationId: string; role: any }): SessionUser => ({ id: u.id, role: u.role, organizationId: u.organizationId });

  try {
    await check("super admin sees every client in their own org only", async () => {
      const ids = await accessibleClientIds(asUser(superA));
      assert.ok(ids.includes(clientA1.id) && ids.includes(clientA2.id), "should see both org-A clients");
      assert.ok(!ids.includes(clientB1.id), "must NOT see org-B client");
    });

    await check("client admin sees only the client they are a member of", async () => {
      const ids = await accessibleClientIds(asUser(adminA1));
      assert.deepStrictEqual(ids, [clientA1.id], "should see exactly one client");
      assert.ok(!ids.includes(clientA2.id), "must NOT see sibling client in same org");
    });

    await check("a super admin of another org cannot see org-A clients", async () => {
      const ids = await accessibleClientIds(asUser(superB));
      assert.ok(!ids.includes(clientA1.id) && !ids.includes(clientA2.id), "cross-org leakage");
    });

    await check("membership in one org does not grant access after org boundary", async () => {
      // adminA1 has no membership anywhere in org B.
      const ids = await accessibleClientIds(asUser(adminA1));
      assert.ok(!ids.includes(clientB1.id));
    });
  } finally {
    // Cascade-delete both throwaway orgs (removes their clients, users, memberships).
    await prisma.organization.deleteMany({ where: { id: { in: [orgA.id, orgB.id] } } });
  }

  console.log(`\n${passed} checks passed${process.exitCode ? " (with failures above)" : ", all green"}.`);
  await prisma.$disconnect();
}

main().catch(async (e) => { console.error(e); process.exitCode = 1; await prisma.$disconnect(); });
