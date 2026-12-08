import { describe, expect, it } from "vitest";
import { conflict, forbidden, toPublicError } from "./errors";

describe("toPublicError", () => {
  it("iş kuralı hatalarını durum koduyla döndürür", () => {
    expect(toPublicError(conflict("Kontenjan dolu."))).toEqual({ status: 409, code: "conflict", message: "Kontenjan dolu." });
    expect(toPublicError(forbidden()).status).toBe(403);
  });

  it("beklenmeyen hatada iç ayrıntıyı sızdırmaz", () => {
    const out = toPublicError(new Error('relation "users" does not exist at /srv/app/db.ts:12'));
    expect(out.status).toBe(500);
    expect(out.message).not.toMatch(/users|srv|db\.ts/);
  });
});
