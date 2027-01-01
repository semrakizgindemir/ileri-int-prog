import { randomBytes } from "node:crypto";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { buildZipBuffer } from "../../src/modules/submissions/html5-zip";

// Ön koşul: `npm run db:migrate && npm run db:seed`; ALLOWED_EMAIL_DOMAIN içinde demo.example olmalı (.env.example'a bakın).
const PASSWORD = "Demo-Parola-2027!";
const ORIGIN = "http://localhost:3000";
const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n", "latin1"); // sentetik

async function login(page: Page, email: string) {
  await page.goto("/giris");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Parola").fill(PASSWORD);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL(/\/panel$/);
}
async function sessionAs(browser: Browser, email: string): Promise<BrowserContext> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await login(page, email);
  await page.close();
  return ctx;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("intro", "1"));
});

test("kayıt: yalnızca BAÜN e-postası; hesap var/yok aynı yanıt", async ({ page }) => {
  await page.goto("/kayit");
  await page.getByLabel("Ad soyad").fill("Deneme Öğrenci");
  await page.getByLabel("BAÜN e-posta adresi").fill("kisi@gmail.com");
  await page.getByRole("button", { name: "Kayıt ol" }).click();
  await expect(page.locator("form [role=alert]")).toContainText("BAÜN e-posta");

  const msgs: string[] = [];
  for (const email of [`kayit-${Date.now()}@demo.example`, "aday@demo.example"]) {
    await page.goto("/kayit");
    await page.getByLabel("Ad soyad").fill("Deneme Öğrenci");
    await page.getByLabel("BAÜN e-posta adresi").fill(email);
    await page.getByRole("button", { name: "Kayıt ol" }).click();
    await expect(page.getByText("E-postana bak")).toBeVisible();
    const text = (await page.getByRole("status").textContent()) ?? "";
    expect(text).toContain(email); // yazdığı adresi görür, yanlışsa düzeltir
    msgs.push(text.replace(email, "<adres>"));
  }
  expect(msgs[0]).toBe(msgs[1]); // yeni hesap ile var olan hesap ayırt edilemez
  expect(msgs[0]).toContain("etkinleştirme bağlantısı");
});

test("başvuru akışı: oturumsuz girişe yönlendirir; başvur → durum görünür; hatalı alan korunur", async ({ page }) => {
  await page.goto("/etkinlik/game-jam-2027/basvuru");
  await expect(page).toHaveURL(/\/giris\?next=/);
  await login(page, "aday@demo.example");

  await page.goto("/etkinlik/game-jam-2027");
  await page.getByRole("link", { name: "Başvur", exact: true }).click();
  await expect(page).toHaveURL(/\/basvuru$/);

  await page.getByLabel("Ad soyad").fill("Ada Aday");
  await page.getByLabel("Öğrenci numarası").fill(`2024${String(Date.now()).slice(-6)}`);
  await page.getByLabel("Telefon").fill("0555 000 00 00");
  await page.getByLabel("Fakülte / yüksekokul").selectOption({ label: "Mühendislik Fakültesi" });
  await page.getByLabel("Bölüm").selectOption({ label: "Bilgisayar Mühendisliği" });
  await page.getByLabel("Sınıf").selectOption("2");
  await page.getByLabel("Genel not ortalaması (4'lük)").fill("5,5"); // geçersiz
  await page.getByLabel("Kategori").selectOption("programmer");
  await page.locator("#transcript").setInputFiles({ name: "transkript.pdf", mimeType: "application/pdf", buffer: PDF });
  await expect(page.getByText("✓ transkript.pdf")).toBeVisible();

  await page.getByRole("button", { name: "Başvuruyu gönder" }).click();
  await expect(page.locator("form [role=alert]").first()).toContainText("1 alan eksik ya da hatalı");
  const gpa = page.getByLabel("Genel not ortalaması (4'lük)");
  await expect(gpa).toHaveAttribute("aria-invalid", "true");
  await expect(gpa).toBeFocused(); // ilk hatalı alana götürür
  await expect(page.getByLabel("Ad soyad")).toHaveValue("Ada Aday"); // hata sonrası alanlar silinmedi
  await expect(page.getByText("✓ transkript.pdf")).toBeVisible();

  await page.getByLabel("Genel not ortalaması (4'lük)").fill("3,25");
  await page.getByRole("button", { name: "Başvuruyu gönder" }).click();
  await expect(page.getByText("Başvurun alındı")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Başvuru durumun" })).toBeVisible();
  await expect(page.getByText("Değerlendirme bekliyor")).toBeVisible();
  await expect(page.getByRole("button", { name: "Başvuruyu güncelle" })).toBeVisible(); // süre içinde güncellenebilir
});

test("transkript uçları: köken/oturum/içerik denetimi; kabul 06 erişim; kabul 19 zararlı dosya", async ({ browser }) => {
  const ada = await sessionAs(browser, "aday@demo.example");
  const url = "/api/events/game-jam-2027/transcript";
  const headers = { origin: ORIGIN, "x-file-name": encodeURIComponent("transkript.pdf"), "content-type": "application/octet-stream" };

  // CSRF: yanlış/eksik köken reddedilir
  expect((await ada.request.post(url, { data: PDF, headers: { ...headers, origin: "https://evil.example" } })).status()).toBe(403);
  expect((await ada.request.post(url, { data: PDF, headers: { "x-file-name": "t.pdf" } })).status()).toBe(403);
  // oturumsuz
  const anon = await browser.newContext();
  expect((await anon.request.post(url, { data: PDF, headers })).status()).toBe(401);

  // kabul 19: zararlı/izinsiz içerik
  const exe = Buffer.concat([Buffer.from("MZ"), Buffer.alloc(100, 1)]);
  expect((await ada.request.post(url, { data: exe, headers })).status()).toBe(400);
  const js = Buffer.from("%PDF-1.4\n<< /JavaScript (app.alert(1)) >>\n%%EOF\n", "latin1");
  expect((await ada.request.post(url, { data: js, headers })).status()).toBe(400);
  expect((await ada.request.post(url, { data: PDF, headers: { ...headers, "x-file-name": encodeURIComponent("t.exe.pdf") } })).status()).toBe(400);
  expect((await ada.request.post(url, { data: Buffer.alloc(11 * 1024 * 1024, 1), headers })).status()).toBe(400);
  expect((await ada.request.post("/api/events/yok-boyle-bir-etkinlik/transcript", { data: PDF, headers })).status()).toBe(404);

  // geçerli yükleme
  const ok = await ada.request.post(url, { data: PDF, headers });
  expect(ok.status()).toBe(201);
  const { fileId } = (await ok.json()) as { fileId: string };

  // kabul 06: sahibi ve etkinliğin organizatörü açar; diğer herkes ve oturumsuz 404
  const own = await ada.request.get(`/api/files/${fileId}`);
  expect(own.status()).toBe(200);
  expect(own.headers()["content-disposition"]).toMatch(/^attachment;/);
  expect(own.headers()["x-content-type-options"]).toBe("nosniff");
  expect(own.headers()["content-security-policy"]).toContain("sandbox");
  expect(own.headers()["content-type"]).toBe("application/pdf");
  expect(Buffer.from(await own.body()).equals(PDF)).toBe(true);

  const org = await sessionAs(browser, "organizator@demo.example");
  expect((await org.request.get(`/api/files/${fileId}`)).status()).toBe(200); // yetkili inceleme
  for (const email of ["katilimci@demo.example", "yabanci@demo.example", "juri@demo.example"]) {
    const other = await sessionAs(browser, email);
    expect((await other.request.get(`/api/files/${fileId}`)).status(), email).toBe(404);
    await other.close();
  }
  expect((await anon.request.get(`/api/files/${fileId}`)).status()).toBe(404);
  expect((await ada.request.get("/api/files/00000000-0000-4000-8000-000000000000")).status()).toBe(404);

  // Aday listeden sağ panelde açılır, Esc ile listeye döner; aynı adres doğrudan tam sayfadır.
  // (Ayrı test değil: her ek giriş, IP başına giriş deneme sınırına yaklaştırır.)
  const page = await org.newPage();
  await page.goto("/panel/etkinlik/game-jam-2027/basvurular");
  await page.getByRole("link", { name: "İncele" }).first().click();
  const sheet = page.getByRole("dialog", { name: "Aday ayrıntısı" });
  await expect(sheet.getByRole("heading", { name: "Benim puanım" })).toBeVisible();
  await expect(page).toHaveURL(/basvurular\/[0-9a-f-]{36}$/);
  const sheetUrl = page.url();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/basvurular$/);
  await page.goto(sheetUrl);
  await expect(page.getByRole("link", { name: "Başvuru listesi" })).toBeVisible();
  await expect(sheet).toBeHidden();

  await Promise.all([ada.close(), org.close(), anon.close()]);
});

test("oyun yükleme: 10 MB üstü paket sunucuya eksiksiz ulaşır; yabancı köken reddedilir", async ({ browser }) => {
  const ctx = await sessionAs(browser, "katilimci@demo.example");
  const url = "/api/events/game-jam-kamp-2026/submission/upload";
  // index.html bilerek yok: kayıt oluşmaz, ama bu hata yalnızca zip dizini (dosyanın SONU) okunabildiyse döner.
  const zip = buildZipBuffer([{ name: "veri.bin", data: randomBytes(12 * 1024 * 1024) }]);
  expect(zip.length).toBeGreaterThan(11 * 1024 * 1024);
  const res = await ctx.request.post(url, { data: zip, headers: { origin: ORIGIN, "content-type": "application/octet-stream" } });
  expect(res.status()).toBe(400);
  expect(((await res.json()) as { error: string }).error).toContain("index.html");
  expect((await ctx.request.post(url, { data: zip, headers: { origin: "https://evil.example" } })).status()).toBe(403);
  await ctx.close();
});
