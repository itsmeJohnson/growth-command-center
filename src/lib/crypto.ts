import crypto from "node:crypto";

// AES-256-GCM encryption for OAuth tokens at rest (spec §21, §34: secure token storage).
// The key is derived from a dedicated secret (falls back to AUTH_SECRET) so tokens are never
// stored in plaintext and never leave the server.

function getKey(): Buffer {
  const secret = process.env.TOKEN_ENCRYPTION_KEY || process.env.AUTH_SECRET;
  if (!secret) throw new Error("TOKEN_ENCRYPTION_KEY or AUTH_SECRET must be set to encrypt tokens.");
  // Normalise any-length secret to a 32-byte key.
  return crypto.createHash("sha256").update(secret).digest();
}

/** Encrypt a string → "v1:<iv>:<authTag>:<ciphertext>" (all base64). */
export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${ciphertext.toString("base64")}`;
}

/** Decrypt a value produced by encryptSecret. Returns null on any tamper/format error. */
export function decryptSecret(payload: string | null | undefined): string | null {
  if (!payload) return null;
  try {
    const [version, ivB64, tagB64, dataB64] = payload.split(":");
    if (version !== "v1") return null;
    const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const plain = Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]);
    return plain.toString("utf8");
  } catch {
    return null;
  }
}
