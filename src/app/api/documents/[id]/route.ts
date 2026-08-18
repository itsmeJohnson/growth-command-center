import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { checkClientAccess } from "@/lib/authz";
import { STORAGE_ROOT } from "@/lib/storage";

// Authenticated, client-scoped document download. Files are never publicly served.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc) return new NextResponse("Not found", { status: 404 });

  // Enforce tenant isolation on every download.
  const access = await checkClientAccess(doc.clientId);
  if (!access) return new NextResponse("Forbidden", { status: 403 });

  try {
    const filePath = path.join(STORAGE_ROOT, doc.clientId, doc.id);
    const data = await readFile(filePath);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": doc.mimeType ?? "application/octet-stream",
        "Content-Disposition": `inline; filename="${encodeURIComponent(doc.name)}"`,
        "Content-Length": String(doc.sizeBytes ?? data.byteLength),
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new NextResponse("File unavailable", { status: 404 });
  }
}
