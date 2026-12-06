import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * v1 message encryption: AES-256-GCM at rest with a key from the environment.
 * Ciphertext format: `v1.<iv>.<authTag>.<ciphertext>` (all base64).
 *
 * v2 will replace this with Signal E2EE. Until that ships, the product must say
 * "encrypted in transit and at rest" — never "end-to-end encrypted".
 */

const ALGORITHM = "aes-256-gcm";
const VERSION = "v1";
const IV_BYTES = 12;
const KEY_BYTES = 32;

/**
 * Resolves the message key. Production must supply a 32-byte base64 key: a
 * missing key there throws rather than deriving one from another secret. In
 * development an unset key is derived from the session secret so the app runs
 * out of the box, and a warning is logged at boot.
 */
export function normalizeMessageKey(
  rawKey: string | undefined,
  fallbackSecret: string,
  { production = false }: { production?: boolean } = {},
): Buffer {
  if (rawKey) {
    const buffer = Buffer.from(rawKey, "base64");
    if (buffer.length !== KEY_BYTES) {
      throw new Error(
        "MESSAGE_ENCRYPTION_KEY must be 32 bytes, base64-encoded (openssl rand -base64 32)",
      );
    }
    return buffer;
  }
  if (production) {
    throw new Error("MESSAGE_ENCRYPTION_KEY is required in production");
  }

  return createHash("sha256")
    .update(`nestly-dev-message-key:${fallbackSecret}`)
    .digest();
}

export function encryptMessage(plaintext: string, key: Buffer): string {
  if (key.length !== KEY_BYTES) {
    throw new Error("Message key must be 32 bytes");
  }
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    VERSION,
    iv.toString("base64"),
    tag.toString("base64"),
    ciphertext.toString("base64"),
  ].join(".");
}

/** Returns null when the payload is malformed or the auth tag does not match. */
export function decryptMessage(payload: string, key: Buffer): string | null {
  try {
    const [version, iv, tag, data] = payload.split(".");
    if (version !== VERSION || !iv || !tag || !data) return null;
    const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(data, "base64")),
      decipher.final(),
    ]);
    return plaintext.toString("utf8");
  } catch {
    return null;
  }
}
