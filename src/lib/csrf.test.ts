import { describe, expect, it } from "vitest";
import { assertSameOrigin } from "./csrf";

const h = (o: Record<string, string>) => new Headers(o);
const APP = "https://jam.example.edu.tr";
const ok = (headers: Headers) => { try { assertSameOrigin(headers, APP); return true; } catch { return false; } };

describe("assertSameOrigin", () => {
  it("aynı origin kabul edilir", () => {
    expect(ok(h({ origin: APP }))).toBe(true);
    expect(ok(h({ "sec-fetch-site": "same-origin" }))).toBe(true);
  });
  it("başka origin, null origin, başlıksız ve çapraz-site reddedilir", () => {
    expect(ok(h({ origin: "https://evil.com" }))).toBe(false);
    expect(ok(h({ origin: "null" }))).toBe(false);
    expect(ok(h({ origin: "https://jam.example.edu.tr.evil.com" }))).toBe(false);
    expect(ok(h({ origin: "http://jam.example.edu.tr" }))).toBe(false);
    expect(ok(h({}))).toBe(false);
    expect(ok(h({ "sec-fetch-site": "cross-site" }))).toBe(false);
  });
});
