import { describe, expect, it } from "vitest";
import { gameAssetHeaders } from "./game-headers";

describe("oyun dosyası başlıkları", () => {
  const h = gameAssetHeaders("text/html", "https://jam.example", "no-store");
  const csp = h["Content-Security-Policy"]!;

  it("sandbox aynı kökene izin vermez ve yalnızca ana site çerçeveleyebilir", () => {
    expect(csp).toContain("sandbox allow-scripts");
    expect(csp).not.toContain("allow-same-origin");
    expect(csp).toContain("frame-ancestors https://jam.example");
  });
  it("oyun dış sunucuya bağlanamaz", () => {
    expect(csp).toContain("connect-src 'self' blob: data:;");
    expect(csp).not.toMatch(/https?:(?!\/\/jam\.example)/);
  });
  it("oyun motoru çıktısı çalışabilir: satır içi betik, WASM ve null kökenden fetch", () => {
    expect(csp).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval'");
    expect(h["Access-Control-Allow-Origin"]).toBe("*");
  });
});
