import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { exe, jpeg, pdf, png } from "../../../tests/fixtures/files";
import { detectType, inspectFile, readLimited, sanitizeFileName } from "./inspect";

const MB = 1024 * 1024;
const opts = (name: string, over: Partial<Parameters<typeof inspectFile>[1]> = {}) => ({ name, allowed: ["pdf", "png", "jpeg"] as const, maxBytes: 10 * MB, ...over });
const rejects = (fn: () => unknown) => { try { fn(); } catch (e) { return e instanceof AppError && e.code === "validation"; } return false; };

describe("tür tespiti (magic bytes)", () => {
  it("içerikten tanır; uzantıya/istemci beyanına bakmaz", () => {
    expect(detectType(pdf())).toBe("pdf");
    expect(detectType(png())).toBe("png");
    expect(detectType(jpeg())).toBe("jpeg");
    expect(detectType(exe())).toBeNull();
    expect(detectType(Buffer.from("<script>alert(1)</script>"))).toBeNull();
  });
});

describe("kabul 19: zararlı/izinsiz dosya reddedilir", () => {
  it("geçerli PDF/PNG/JPEG kabul edilir ve içerikten MIME verilir", () => {
    expect(inspectFile(pdf(), opts("transkript.pdf"))).toMatchObject({ type: "pdf", mime: "application/pdf" });
    expect(inspectFile(png(), opts("tarama.PNG")).mime).toBe("image/png");
    expect(inspectFile(jpeg(), opts("foto.jpg")).type).toBe("jpeg");
    expect(inspectFile(jpeg(), opts("foto.jpeg")).type).toBe("jpeg");
  });

  it("çalıştırılabilir dosya .pdf adıyla gelse de reddedilir", () => {
    expect(rejects(() => inspectFile(exe(), opts("transkript.pdf")))).toBe(true);
  });

  it("uzantı içerikle uyuşmuyorsa ve çift uzantıysa reddedilir", () => {
    expect(rejects(() => inspectFile(pdf(), opts("transkript.png")))).toBe(true);
    expect(rejects(() => inspectFile(pdf(), opts("transkript")))).toBe(true);
    expect(rejects(() => inspectFile(pdf(), opts("rapor.exe.pdf")))).toBe(true);
    expect(rejects(() => inspectFile(pdf(), opts("a.php.pdf")))).toBe(true);
    expect(rejects(() => inspectFile(png(), opts("resim.html.png")))).toBe(true);
  });

  it("PDF'te etkin içerik (betik, otomatik eylem, gömülü dosya, başlatma) reddedilir", () => {
    for (const bad of ["/JavaScript (app.alert(1))", "/JS (x)", "/OpenAction 2 0 R", "/Launch /Win", "/EmbeddedFile", "/AA << >>", "/SubmitForm", "/RichMedia"]) {
      expect(rejects(() => inspectFile(pdf(bad), opts("t.pdf"))), bad).toBe(true);
    }
    expect(inspectFile(pdf("/JSON /Title (x)"), opts("t.pdf")).type).toBe("pdf"); // benzer ad yanlış alarm vermez
  });

  it("bozuk/eksik dosya, boş dosya ve boyut aşımı reddedilir", () => {
    expect(rejects(() => inspectFile(Buffer.from("%PDF-1.4\nyarım"), opts("t.pdf")))).toBe(true);
    expect(rejects(() => inspectFile(png(50).subarray(0, 30), opts("t.png")))).toBe(true);
    expect(rejects(() => inspectFile(Buffer.alloc(0), opts("t.pdf")))).toBe(true);
    expect(rejects(() => inspectFile(png(11 * MB), opts("t.png")))).toBe(true);
    expect(rejects(() => inspectFile(png(2 * MB), opts("t.png", { maxBytes: 1 * MB })))).toBe(true);
    expect(rejects(() => inspectFile(jpeg(), opts("t.jpg", { allowed: ["pdf"] })))).toBe(true); // amaç türe izin vermiyor
  });
});

describe("dosya adı yalnızca görüntüleme metnidir", () => {
  it("yol bileşenleri, denetim ve yön karakterleri atılır; uzunluk sınırlanır", () => {
    expect(sanitizeFileName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFileName("C:\\Users\\x\\transkript.pdf")).toBe("transkript.pdf");
    expect(sanitizeFileName("a\u0000b\u202ec.pdf")).toBe("abc.pdf");
    expect(sanitizeFileName("   ")).toBe("dosya");
    expect(sanitizeFileName("...gizli.pdf")).toBe("gizli.pdf");
    const long = sanitizeFileName("x".repeat(500) + ".pdf");
    expect(long.length).toBeLessThanOrEqual(100);
    expect(long.endsWith(".pdf")).toBe(true);
  });
});

describe("akış sınırı", () => {
  const stream = (n: number, chunk = 1024) => new ReadableStream<Uint8Array>({
    start(c) { for (let i = 0; i < n; i += chunk) c.enqueue(new Uint8Array(Math.min(chunk, n - i))); c.close(); },
  });
  it("sınır içinde tamamını okur; aşınca keser", async () => {
    expect((await readLimited(stream(5000), 10_000)).length).toBe(5000);
    await expect(readLimited(stream(50_000), 10_000)).rejects.toMatchObject({ code: "validation" });
    await expect(readLimited(null, 10)).rejects.toMatchObject({ code: "validation" });
  });
});
