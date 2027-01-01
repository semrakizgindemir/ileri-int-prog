import { expect, test } from "@playwright/test";

// DEMO_LOGIN=1 playwright.config.ts'te açılır. Ön koşul: seed.
test("siteyi gez: parolasız rol değiştirilir, madde kendi ekranını açar", async ({ page }) => {
  await page.goto("/giris");
  await page.getByRole("link", { name: "Siteyi hesapsız gez" }).click();
  await page.getByRole("button", { name: /^1?\s*Başvuran öğrenci|Jüri üyesi/ }).last().click();
  await expect(page).toHaveURL(/\/game-jam-kamp-2026\/juri$/);
  await page.getByRole("link", { name: "Başka rolle gez" }).click();
  await page.getByRole("button", { name: /Kabul ve davetler/ }).click();
  await expect(page).toHaveURL(/\/game-jam-kamp-2026\/kabul$/);
  await expect(page.getByText("Orhan Organizatör")).toBeVisible();
});

test("girişsiz açılan panel bağlantısı (QR yoklama) girişten sonra kaybolmaz", async ({ page }) => {
  const path = "/panel/etkinlik/game-jam-kamp-2026/yoklama?qr=ornek-kod";
  await page.goto(path);
  await expect(page).toHaveURL(/\/giris\?next=/);
  expect(new URL(page.url()).searchParams.get("next")).toBe(path);
});

test("arşivlenmiş etkinlik panelde salt okunur görünür", async ({ page }) => {
  await page.goto("/gez");
  await page.getByRole("button", { name: /^\s*6?\s*Organizatör/ }).first().click();
  await page.waitForURL(/game-jam-kamp-2026$/);
  await page.goto("/panel/etkinlik/game-jam-2026/ayarlar");
  await expect(page.getByText("Bu etkinlik arşivde, yalnızca okunur.")).toBeVisible();
  await expect(page.locator("main form button:visible")).toHaveCount(0);
});

test("yöneticiye kişisel bölümler gösterilmez; biten etkinliğin sonucu açıktır", async ({ page }) => {
  await page.goto("/gez");
  await page.getByRole("button", { name: /Sistem yöneticisi.*Etkinlik açar/ }).first().click();
  await page.waitForURL(/\/panel/);
  const K = "/panel/etkinlik/game-jam-kamp-2026";
  await page.goto(`${K}/yoklama`);
  await expect(page.getByRole("heading", { name: "QR ile yoklama" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Yoklama ver" })).toHaveCount(0);
  await page.goto(`${K}/yaratici`);
  await expect(page.getByRole("heading", { level: 1, name: "Yaratıcı girdiler", exact: true })).toBeVisible();
  await page.goto(`${K}/juri`);
  await expect(page.getByText("Sana atanan oyun yok")).toHaveCount(0);
  await page.goto("/etkinlik/game-jam-2026"); // biten etkinliğin iki adresi aynı sayfaya çıkar
  await expect(page).toHaveURL(/\/arsiv\/game-jam-2026$/);
  await page.getByRole("link", { name: "Jüri puanlarını gör" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Örnek Jam: sonuçlar" })).toBeVisible();
  await expect(page.locator("main ol > li").first()).toContainText("Körfez Koşucusu");
});

test("bildirim ve hesap etkinliğin içinde açılır, soldaki menü kaybolmaz", async ({ page }) => {
  await page.goto("/gez");
  await page.getByRole("button", { name: /^\s*3?\s*Eğitmen/ }).first().click();
  const menu = page.getByRole("navigation", { name: "Etkinlik menüsü" });
  for (const [link, title] of [[/^Bildirimler/, "Bildirimler"], [/Ece Eğitmen/, "Hesabım"]] as const) {
    await page.getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Program" })).toBeVisible();
  }
  await menu.getByRole("link", { name: "Program" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Oturumlar" })).toBeVisible();
  await page.getByRole("link", { name: "Etkinliklerim", exact: true }).click();
  await expect(page).toHaveURL(/\/panel$/);
});

test("aday süzgeci sayfayı yenilemez, Temizle alanları boşaltır", async ({ page }) => {
  await page.goto("/gez");
  await page.getByRole("button", { name: /^\s*6?\s*Organizatör/ }).first().click();
  await page.getByRole("link", { name: "Başvurular", exact: true }).first().click();
  const q = page.getByRole("searchbox", { name: "Aday ara" });
  await q.fill("Kaan");
  await page.evaluate(() => Object.assign(window, { ayni: true }));
  await page.getByRole("button", { name: "Filtrele" }).click();
  await expect(page).toHaveURL(/basvurular\?q=Kaan$/);
  await expect(page.getByText("1 aday")).toBeVisible();
  await page.getByRole("link", { name: "Temizle" }).click();
  await expect(q).toHaveValue("");
  expect(await page.evaluate(() => "ayni" in window)).toBe(true);
});
