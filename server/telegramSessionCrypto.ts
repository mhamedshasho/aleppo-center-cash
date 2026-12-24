import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const NONCE_BYTES = 12;

function getEncryptionKey() {
  const encoded = process.env.TELEGRAM_SESSION_ENCRYPTION_KEY;
  if (!encoded) throw new Error("TELEGRAM_SESSION_ENCRYPTION_KEY is not configured");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) {
    throw new Error("TELEGRAM_SESSION_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
  }
  return key;
}

export type EncryptedTelegramSession = {
  ciphertext: string;
  nonce: string;
  tag: string;
  keyVersion: 1;
}

/** Encrypt a GramJS StringSession before it is persisted in the private DB schema. */
export function encryptTelegramSession(session: string): EncryptedTelegramSession {
  if (!session) throw new Error("Telegram session cannot be empty");
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), nonce);
  const ciphertext = Buffer.concat([cipher.update(session, "utf8"), cipher.final()]);
  return {
    ciphertext: ciphertext.toString("base64"),
    nonce: nonce.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    keyVersion: 1,
  };
}

/** Decrypt only inside the trusted server process; never return this value to the browser. */
export function decryptTelegramSession(input: EncryptedTelegramSession): string {
  if (input.keyVersion !== 1) throw new Error("Unsupported Telegram session key version");
  const decipher = createDecipheriv(
    ALGORITHM,
    getEncryptionKey(),
    Buffer.from(input.nonce, "base64"),
  );
  decipher.setAuthTag(Buffer.from(input.tag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(input.ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
