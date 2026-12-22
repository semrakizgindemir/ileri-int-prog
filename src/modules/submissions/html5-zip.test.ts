import { describe, expect, it } from "vitest";
import { buildZipBuffer, extractAndValidateHtml5Zip, validateGameEntryPath } from "./html5-zip";

describe("HTML5 ZIP güvenlik doğrulaması (kabul 23 / PDF 24)", () => {
  it("geçerli HTML5 oyun paketini açar ve MIME türlerini sabit tablodan atar", () => {
    const zip = buildZipBuffer([
      { name: "index.html", data: "<!doctype html><html><body>Game</body></html>" },
      { name: "assets/main.js", data: "console.log('ok');" },
    ]);
    const res = extractAndValidateHtml5Zip(zip);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.files).toHaveLength(2);
      expect(res.files[0]!.mime).toBe("text/html; charset=utf-8");
      expect(res.files[1]!.mime).toBe("application/javascript; charset=utf-8");
    }
  });

  it("Godot ve Unity web çıktılarının veri dosyalarını kabul eder", () => {
    for (const name of ["index.wasm", "index.pck", "Build/oyun.data"]) expect(validateGameEntryPath(name).ok).toBe(true);
  });

  it("yol geçişi (../), mutlak yol, çift uzantı, izinsiz uzantı, eksik index.html ve zip bombasını reddeder", () => {
    expect(validateGameEntryPath("../evil.js").ok).toBe(false);
    expect(validateGameEntryPath("/etc/passwd.txt").ok).toBe(false);
    expect(validateGameEntryPath("a\\b.js").ok).toBe(false);
    expect(validateGameEntryPath("index.exe.html").ok).toBe(false);
    expect(validateGameEntryPath("shell.php").ok).toBe(false);

    // index.html eksik
    expect(extractAndValidateHtml5Zip(buildZipBuffer([{ name: "game.js", data: "1" }])).ok).toBe(false);
    // ../ içeren zip
    expect(extractAndValidateHtml5Zip(buildZipBuffer([{ name: "index.html", data: "x" }, { name: "../escape.js", data: "y" }])).ok).toBe(false);
    // zip bombası (yüksek sıkıştırmalı 2 MB sıfır verisi, 100 KB limitle reddedilir)
    const bomb = buildZipBuffer([{ name: "index.html", data: Buffer.alloc(2 * 1024 * 1024, 0) }]);
    expect(extractAndValidateHtml5Zip(bomb, { maxTotalBytes: 100 * 1024, maxSingleBytes: 100 * 1024 }).ok).toBe(false);
  });
});
