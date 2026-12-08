import { createHash, randomBytes } from "node:crypto";

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** 256 bit rastgele jeton. İstemciye ham hâli gider; veritabanında yalnızca SHA-256 özeti tutulur. */
export function newToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url"); // 43 karakter
  return { token, hash: sha256(token) };
}

export const TOKEN_LENGTH = 43;
export const looksLikeToken = (t: unknown): t is string => typeof t === "string" && t.length === TOKEN_LENGTH && /^[A-Za-z0-9_-]+$/.test(t);
