import { requireClientAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { Can } from "@/lib/rbac";
import { DocumentManager, type DocDTO } from "@/components/document-manager";

export default async function DocumentsPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const { user, client, isReadOnly } = await requireClientAccess(clientId);

  const documents = await prisma.document.findMany({ where: { clientId }, orderBy: { createdAt: "desc" } });
  const dtos: DocDTO[] = documents.map((d) => ({
    id: d.id, name: d.name, category: d.category, url: d.url, mimeType: d.mimeType,
    sizeBytes: d.sizeBytes, uploadedBy: d.uploadedBy, createdAt: d.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
        <p className="text-sm text-muted-foreground">
          Audits, reports, strategy and shared files for {client.name}. Access is restricted to this account.
        </p>
      </div>
      <DocumentManager
        clientId={clientId}
        documents={dtos}
        canUpload={!isReadOnly}
        canDelete={Can.editClientConfig(user.role)}
      />
    </div>
  );
}
