import { describe, expect, it } from "vitest";
import { buildAppCsp, isGameHost } from "./proxy";

describe("proxy nonce CSP & GAME_ORIGIN host isolation", () => {
  it("üretimde nonce'lu sıkı CSP üretir, unsafe-eval ve unsafe-inline script içermez", () => {
    const csp = buildAppCsp("testNonce123==", {
      isDev: false,
      gameOrigin: "https://games.baun-jam.edu.tr",
      appUrl: "https://baun-jam.edu.tr",
    });
    expect(csp).toContain("script-src 'self' 'nonce-testNonce123==' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("frame-src 'self' https://games.baun-jam.edu.tr");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("yerel HTTP ortamında upgrade-insecure-requests eklemez ve dev ortamında unsafe-eval açar", () => {
    const csp = buildAppCsp("devNonce==", {
      isDev: true,
      gameOrigin: "http://localhost:3000",
      appUrl: "http://localhost:3000",
    });
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });

  it("GAME_ORIGIN host ayrımını doğru yapar", () => {
    expect(isGameHost("games.example.com", "https://games.example.com")).toBe(true);
    expect(isGameHost("app.example.com", "https://games.example.com")).toBe(false);
    expect(isGameHost(null, "https://games.example.com")).toBe(false);
  });
});
