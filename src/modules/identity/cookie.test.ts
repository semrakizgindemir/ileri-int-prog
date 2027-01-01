import { describe, expect, it } from "vitest";
import { sessionCookie } from "./cookie";

describe("oturum çerezi", () => {
  it("canlıda Secure ve __Host-; yerel http'de Safari'nin de sakladığı düz çerez", () => {
    const live = { name: "__Host-session", secure: true }, local = { name: "session", secure: false };
    expect(sessionCookie("production", "https://jam.ornek.edu.tr")).toEqual(live);
    for (const u of ["http://localhost:3000", "http://127.0.0.1:3010/", "http://[::1]:3000"]) expect(sessionCookie("production", u)).toEqual(local);
    // Yerel sayılmayanlar: adres yoksa, dış http adresi ya da localhost'a benzeyen alan adı
    for (const u of ["", "http://jam.ornek.edu.tr", "http://localhost.evil.example", "https://localhost:3000"]) expect(sessionCookie("production", u)).toEqual(live);
    expect(sessionCookie("development", "http://localhost:3000")).toEqual(local);
  });
});
