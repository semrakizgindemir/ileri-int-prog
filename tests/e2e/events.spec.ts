import { expect, test, type Page } from "@playwright/test";

// Ön koşul: `npm run db:migrate && npm run db:seed`.
const PASSWORD = "Demo-Parola-2027!";

async function loginOk(page: Page, email: string) {
  await page.goto("/giris");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Parola").fill(PASSWORD);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL(/\/panel$/);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("intro", "1"));
});

test("ana sayfa içeriği veritabanından gelir (sahte sabit veri yok)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 2, name: "BAUNTEK Game Jam IV", exact: true })).toBeVisible();
  await expect(page.getByText("Son başvuru").first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Önceki Game Jam'ler" })).toBeVisible();
  await page.getByRole("link", { name: "Arşivi aç" }).click();
  await expect(page.locator('a[href="/arsiv/game-jam-2026"]')).toContainText("Örnek Jam"); // arşivlenmiş etkinlik
});

test("yayındaki etkinlik herkese açık; yönetim ayarları organizatöre özel", async ({ page }) => {
  expect((await page.goto("/etkinlik/game-jam-2027"))?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("BAUNTEK Game Jam IV");
  await loginOk(page, "katilimci@demo.example");
  expect((await page.goto("/panel/etkinlik/game-jam-kamp-2026/ayarlar"))?.status()).toBe(404);
  expect((await page.goto("/panel/yonetim/etkinlikler"))?.status()).toBe(404);
});

test("yönetici taslak etkinlik açar; taslak herkese kapalı; tarih+tema ile yayınlanınca görünür", async ({ page, browser }) => {
  const slug = `e2e-jam-${Date.now()}`;
  await loginOk(page, "admin@demo.example");
  await page.goto("/panel/yonetim/etkinlikler");
  await page.getByRole("button", { name: "Yeni etkinlik" }).click();
  await page.getByLabel("Etkinlik adı").fill("E2E Deneme Jam");
  await page.getByLabel("Adres (örn. game-jam-2028)").fill(slug);
  await page.getByRole("button", { name: "Taslak etkinlik aç" }).click();
  await page.waitForURL(new RegExp(`/panel/etkinlik/${slug}/ayarlar`));

  const anon = await browser.newContext();
  const anonPage = await anon.newPage();
  expect((await anonPage.goto(`/etkinlik/${slug}`))?.status()).toBe(404); // taslak sızmaz

  // tarihsiz yayın reddedilir
  await page.getByLabel("Durum").selectOption("published");
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(page.locator("form [role=alert]").first()).toContainText("tarih");
  await expect(page.getByLabel("Durum")).toHaveValue("published"); // hata sonrası girilenler silinmez

  await page.getByLabel("Son başvuru").fill("2027-11-24T23:59");
  await page.getByLabel("Başlangıç").fill("2027-12-20T10:00");
  await page.getByLabel("Kısa açıklama").fill("Deneme etkinliği");
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(page.getByRole("status").first()).toContainText("kaydedildi");

  await page.goto(`/panel/etkinlik/${slug}/ayarlar/tema`);
  await page.getByLabel("Renk paleti").selectOption("night");
  await page.getByRole("button", { name: "Temayı kaydet" }).click();
  await expect(page.getByText("Tema kaydedildi")).toBeVisible();

  expect((await anonPage.goto(`/etkinlik/${slug}`))?.status()).toBe(200);
  await expect(anonPage.getByRole("heading", { level: 1 })).toHaveText("E2E Deneme Jam");
  await expect(anonPage.locator("[data-palette=night]").first()).toBeVisible(); // etkinliğin kendi teması
  await anon.close();
});

test("https dışı logo adresi reddedilir", async ({ page }) => {
  await loginOk(page, "organizator@demo.example");
  await page.goto("/panel/etkinlik/game-jam-2027/ayarlar/tema");
  await page.getByLabel("Logo adresi (https://…)").evaluate((el: HTMLInputElement) => { el.type = "text"; });
  await page.getByLabel("Logo adresi (https://…)").fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Temayı kaydet" }).click();
  await expect(page.getByText("Yalnızca https://")).toBeVisible();
});

test("vitrin ve aşamalar: organizatör ekler, herkese açık sayfada görünür; gizli olan görünmez; tema geri yüklenir", async ({ page, browser }) => {
  const stamp = Date.now();
  await loginOk(page, "organizator@demo.example");
  const anon = await browser.newContext();
  const pub = await anon.newPage();

  // vitrin: görünür sponsor + gizli sponsor + SSS
  await page.goto("/panel/etkinlik/game-jam-2027/ayarlar/vitrin");
  const modal = page.locator("dialog[open]");
  const added = page.getByText("Eklendi.");
  await page.getByRole("button", { name: "Sponsorlar: yeni kayıt" }).click();
  await modal.getByLabel("Sponsor adı").fill(`Görünür Sponsor ${stamp}`);
  await modal.getByRole("button", { name: "Ekle" }).click();
  await expect(added.last()).toBeVisible();
  await expect(modal).toHaveCount(0); // kayıttan sonra pencere kapanır
  await page.getByRole("button", { name: "Sponsorlar: yeni kayıt" }).click();
  await modal.getByLabel("Sponsor adı").fill(`Gizli Sponsor ${stamp}`);
  await modal.getByLabel("Herkese açık").uncheck();
  await modal.getByRole("button", { name: "Ekle" }).click();
  await expect(modal).toHaveCount(0);
  await expect(page.locator('section[aria-labelledby="h-sponsor"]').getByText(`Gizli Sponsor ${stamp}`)).toBeVisible();
  await page.getByRole("button", { name: "Sıkça sorulan sorular: yeni kayıt" }).click();
  await modal.getByLabel("Soru").fill(`Soru ${stamp}?`);
  await modal.getByRole("button", { name: "Ekle" }).click();
  await expect(modal.getByRole("alert")).toContainText("yanıt"); // yanıtsız SSS reddedilir
  await modal.getByLabel("Yanıt").fill("Yanıt metni");
  await modal.getByRole("button", { name: "Ekle" }).click();
  await expect(modal).toHaveCount(0);

  // aşama: eğitim aşaması tarihli ve görünür
  await page.goto("/panel/etkinlik/game-jam-2027/ayarlar/asamalar");
  await page.getByLabel("Başlangıç").nth(1).fill("2027-12-01T10:00");
  await page.getByLabel("Bitiş").nth(1).fill("2027-12-10T18:00");
  await page.getByRole("button", { name: "Aşamaları kaydet" }).click();
  await expect(page.getByText("Aşamalar kaydedildi.")).toBeVisible();

  await pub.goto("/etkinlik/game-jam-2027");
  await expect(pub.getByText(`Görünür Sponsor ${stamp}`)).toBeVisible();
  await expect(pub.getByText(`Gizli Sponsor ${stamp}`)).toHaveCount(0);
  await expect(pub.getByText(`Soru ${stamp}?`)).toBeVisible();
  await expect(pub.getByRole("heading", { name: "Takvim" })).toBeVisible();

  // tema geçmişi: iki kayıt, eskisine geri yükle
  const currentThemeItem = page.locator("li", { hasText: "(güncel)" });
  await page.goto("/panel/etkinlik/game-jam-2027/ayarlar/tema");
  await page.getByLabel("Renk paleti").selectOption("night");
  await page.getByRole("button", { name: "Temayı kaydet" }).click();
  await expect(currentThemeItem).toContainText("night");
  await page.getByLabel("Renk paleti").selectOption("retro");
  await page.getByRole("button", { name: "Temayı kaydet" }).click();
  await expect(currentThemeItem).toContainText("retro");
  await page.getByRole("button", { name: "Geri yükle" }).first().click();
  await page.getByRole("button", { name: "Uygula" }).click(); // onay penceresi
  await expect(currentThemeItem).toContainText("night");
  await page.reload();
  await expect(page.getByLabel("Renk paleti")).toHaveValue("night");
  // test sonrası seed temasına dön (varsayılan: poster)
  await page.getByLabel("Renk paleti").selectOption("poster");
  await page.getByRole("button", { name: "Temayı kaydet" }).click();
  await expect(currentThemeItem).toContainText("poster");
  await anon.close();
});

test("yetkisiz kullanıcı vitrin/aşama/tema ayar sayfalarında 404 görür", async ({ page }) => {
  await loginOk(page, "katilimci@demo.example");
  for (const p of ["ayarlar", "ayarlar/kurallar", "ayarlar/tema", "ayarlar/asamalar", "ayarlar/vitrin"]) {
    expect((await page.goto(`/panel/etkinlik/game-jam-kamp-2026/${p}`))?.status()).toBe(404);
  }
});
