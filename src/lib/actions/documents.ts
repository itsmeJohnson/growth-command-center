"use server";

import { revalidatePath } from "next/cache";
import { writeFile, mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { checkClientAccess, logActivity } from "@/lib/authz";
import { Can } from "@/lib/rbac";
import { STORAGE_ROOT, MAX_UPLOAD_BYTES, ALLOWED_UPLOAD_MIME } from "@/lib/storage";

export type DocState = { error?: string; ok?: boolean };

export async function uploadDocumentAction(_prev: DocState, formData: FormData): Promise<DocState> {
  const clientId = String(formData.get("clientId") ?? "");
  const category = String(formData.get("category") ?? "") || null;
  const file = formData.get("file");

  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  // Internal staff and client admins can upload (clients upload requested docs, spec §10).
  if (!Can.writeAny(access.user.role)) return { error: "You do not have permission to upload." };

  if (!(file instanceof File) || file.size === 0) return { error: "Please choose a file." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "File is too large (max 15 MB)." };
  if (!ALLOWED_UPLOAD_MIME.has(file.type)) return { error: `File type not allowed (${file.type || "unknown"}).` };

  const doc = await prisma.document.create({
    data: {
      clientId,
      name: file.name.slice(0, 200),
      category,
      url: "", // filled after we know the id
      mimeType: file.type,
      sizeBytes: file.size,
      uploadedBy: access.user.name ?? access.user.email ?? "user",
    },
  });

  try {
    const dir = path.join(STORAGE_ROOT, clientId);
    await mkdir(dir, { recursive: true });
    const buffer = Buffer.from(await file.arrayBuffer());
    // Stored under the document id — no user-controlled path, so path traversal is impossible.
    await writeFile(path.join(dir, doc.id), buffer);
    await prisma.document.update({ where: { id: doc.id }, data: { url: `/api/documents/${doc.id}` } });
  } catch (err) {
    await prisma.document.delete({ where: { id: doc.id } }).catch(() => {});
    return { error: "Upload failed while saving the file." };
  }

  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "document.upload", entityType: "Document", entityId: doc.id, meta: { name: doc.name } });
  revalidatePath(`/c/${clientId}/documents`);
  return { ok: true };
}

export async function deleteDocumentAction(clientId: string, documentId: string) {
  const access = await checkClientAccess(clientId);
  if (!access) return { error: "Not authorised." };
  if (!Can.editClientConfig(access.user.role)) return { error: "No permission." };
  const doc = await prisma.document.findFirst({ where: { id: documentId, clientId } });
  if (!doc) return { error: "Not found." };
  await unlink(path.join(STORAGE_ROOT, clientId, documentId)).catch(() => {});
  await prisma.document.delete({ where: { id: documentId } });
  await logActivity({ organizationId: access.user.organizationId, userId: access.user.id, clientId, action: "document.delete", entityId: documentId });
  revalidatePath(`/c/${clientId}/documents`);
  return { ok: true };
}
