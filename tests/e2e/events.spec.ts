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
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("BAUNTEK");
  await expect(page.getByText("SON BAŞVURU").first()).toBeVisible();
  await expect(page.getByText("BAUNTEK Game Jam I")).toBeVisible(); // arşivlenmiş etkinlik kartı
});

test("yayındaki etkinlik herkese açık; yönetim ayarları organizatöre özel", async ({ page }) => {
  expect((await page.goto("/etkinlik/game-jam-2027"))?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("BAUNTEK");
  await loginOk(page, "katilimci@demo.example");
  expect((await page.goto("/panel/etkinlik/game-jam-2027/ayarlar"))?.status()).toBe(404);
  expect((await page.goto("/panel/yonetim/etkinlikler"))?.status()).toBe(404);
});

test("yönetici taslak etkinlik açar; taslak herkese kapalı; tarih+tema ile yayınlanınca görünür", async ({ page, browser }) => {
  const slug = `e2e-jam-${Date.now()}`;
  await loginOk(page, "admin@demo.example");
  await page.goto("/panel/yonetim/etkinlikler");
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
  await page.goto("/panel/etkinlik/game-jam-2027/ayarlar");
  await page.getByLabel("Logo adresi (https://…)").evaluate((el: HTMLInputElement) => { el.type = "text"; });
  await page.getByLabel("Logo adresi (https://…)").fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Temayı kaydet" }).click();
  await expect(page.getByText("Yalnızca https://")).toBeVisible();
});
