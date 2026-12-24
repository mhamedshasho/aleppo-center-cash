import { createPublicKey, verify as verifySignature } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

type JwtClaims = {
  sub?: string;
  iss?: string;
  aud?: string | string[];
  exp?: number;
  nbf?: number;
};

type Jwk = {
  kid?: string;
  kty?: string;
  crv?: string;
  x?: string;
  alg?: string;
  use?: string;
  [key: string]: unknown;
};

type JwksDocument = { keys?: Jwk[] };
type AuthenticatedRequest = Request & { authUserId?: string };

let cachedKeys: Jwk[] = [];
let cacheExpiresAt = 0;

function authBaseUrl() {
  const value = process.env.NEON_AUTH_URL;
  if (!value) throw new Error("NEON_AUTH_URL is not configured");
  return value.replace(/\/+$/, "");
}

async function getSigningKeys() {
  if (cachedKeys.length && Date.now() < cacheExpiresAt) return cachedKeys;
  const response = await fetch(`${authBaseUrl()}/.well-known/jwks.json`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Unable to retrieve Neon Auth signing keys");
  const document = await response.json() as JwksDocument;
  if (!Array.isArray(document.keys) || document.keys.length === 0) {
    throw new Error("Neon Auth returned no signing keys");
  }
  cachedKeys = document.keys;
  cacheExpiresAt = Date.now() + 10 * 60 * 1000;
  return cachedKeys;
}

function decodeSegment<T>(segment: string): T {
  return JSON.parse(Buffer.from(segment, "base64url").toString("utf8")) as T;
}

/**
 * Verify a Managed Better Auth access token using the public JWKS endpoint.
 * Only the authenticated subject is returned to route handlers.
 */
export async function verifyNeonAccessToken(token: string): Promise<{ userId: string; claims: JwtClaims }> {
  if (!token || token.length > 16_384) throw new Error("Invalid access token");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Malformed access token");

  const header = decodeSegment<{ alg?: string; kid?: string }>(parts[0]);
  const claims = decodeSegment<JwtClaims>(parts[1]);
  if (header.alg !== "EdDSA" || !header.kid) throw new Error("Unsupported access token algorithm");

  const issuer = new URL(authBaseUrl()).origin;
  const now = Math.floor(Date.now() / 1000);
  const audienceMatches = Array.isArray(claims.aud)
    ? claims.aud.includes(issuer)
    : claims.aud === issuer;
  if (
    claims.iss !== issuer ||
    !audienceMatches ||
    !claims.sub ||
    typeof claims.exp !== "number" ||
    claims.exp <= now
  ) {
    throw new Error("Expired or invalid access token claims");
  }
  if (typeof claims.nbf === "number" && claims.nbf > now) {
    throw new Error("Access token is not active yet");
  }

  const keys = await getSigningKeys();
  const jwk = keys.find((key) => key.kid === header.kid && key.kty === "OKP" && key.crv === "Ed25519");
  if (!jwk) throw new Error("No matching Neon Auth signing key");

  const publicKey = createPublicKey({ key: jwk as JsonWebKey, format: "jwk" });
  const signedContent = Buffer.from(`${parts[0]}.${parts[1]}`);
  const signature = Buffer.from(parts[2], "base64url");
  if (!verifySignature(null, signedContent, publicKey, signature)) {
    throw new Error("Invalid access token signature");
  }

  return { userId: claims.sub, claims };
}

export async function requireNeonUser(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  const authorization = request.header("authorization") ?? "";
  const match = authorization.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) {
    response.status(401).json({ error: "Authentication required" });
    return;
  }

  try {
    const identity = await verifyNeonAccessToken(match[1]);
    (request as AuthenticatedRequest).authUserId = identity.userId;
    next();
  } catch {
    response.status(401).json({ error: "Invalid or expired session" });
  }
}

export function getAuthenticatedUserId(request: Request) {
  return (request as AuthenticatedRequest).authUserId ?? null;
}
