import { expect, test } from "@playwright/test";

test.describe("ana sayfa: cam açılışı, süreç durakları, koşu oyunu", () => {
  test("açılış her tam yüklemede oynar, 'Atla' ile geçilir ve hero metni belirir", async ({ page }) => {
    await page.goto("/");
    const fx = page.locator("canvas.intro-fx");
    await expect(fx).toBeVisible();
    await expect(page.locator(".hero-text")).toHaveCSS("opacity", "0");
    await page.getByRole("button", { name: /Atla/ }).click({ timeout: 10_000 });
    await expect(fx).toBeHidden();
    await expect(page.locator(".hero-text")).toHaveCSS("opacity", "1");
    // Yeniden yükleme (tam sayfa) tekrar oynatır
    await page.reload();
    await expect(page.locator("canvas.intro-fx")).toBeVisible();
  });

  test("hareket azaltma açıkken açılış hiç oynamaz", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.locator("canvas.intro-fx")).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await ctx.close();
  });

  test("koşu oyunu: düğmeyle açılır, engele çarpınca GAME OVER, boşluk yeniden başlatır, Esc çıkar", async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem("intro", "1"));
    await page.goto("/");
    const hero = page.locator("#hero"), status = hero.getByRole("status"), play = page.getByRole("button", { name: "Dinoyla oyna" });
    await expect(async () => { if (await play.isVisible()) await play.click(); await expect(hero).toHaveAttribute("data-playing", "true", { timeout: 500 }); }).toPass();
    await expect(status).toContainText("GAME OVER", { timeout: 30_000 }); // zıplamayan dino ilk ağaca çarpar
    await page.waitForTimeout(500);
    await page.keyboard.press("Space");
    await expect(status).not.toContainText("GAME OVER");
    await page.keyboard.press("Escape");
    await expect(hero).toHaveAttribute("data-playing", "false");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const pause = page.getByRole("button", { name: "Hareketi durdur" });
    await pause.click();
    await expect(pause).toHaveAttribute("aria-pressed", "true");
    await pause.click();
    await expect(pause).toHaveAttribute("aria-pressed", "false");
  });

  test("açılışta oyun kendi kendine oynanır; boşluk kontrolü ziyaretçiye verir, Esc gösterime döndürür", async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem("intro", "1"));
    await page.goto("/");
    const hero = page.locator("#hero");
    await expect(hero).toHaveAttribute("data-playing", "false");
    await expect(page.getByText("Boşluğa bas, sen oyna")).toBeVisible();
    await expect(async () => { await page.keyboard.press("Space"); await expect(hero).toHaveAttribute("data-playing", "true", { timeout: 500 }); }).toPass();
    await expect(hero.getByRole("status")).not.toContainText("GAME OVER");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.keyboard.press("Escape");
    await expect(hero).toHaveAttribute("data-playing", "false");
    // Sahne ekranda değilken boşluk sayfanındır.
    await page.evaluate(() => window.scrollTo({ top: window.innerHeight, behavior: "instant" }));
    await page.keyboard.press("Space");
    await expect(hero).toHaveAttribute("data-playing", "false");
  });

  test("oyun tuşları form alanlarını bozmaz (input içinde boşluk yazılır)", async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem("intro", "1"));
    await page.goto("/giris");
    await page.getByLabel("E-posta").fill("a b");
    await expect(page.getByLabel("E-posta")).toHaveValue("a b");
  });

  test("süreç durakları: 6 durak, seçilince metin değişir; sahne etkinliğin aşamasında açılır", async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem("intro", "1"));
    await page.goto("/");
    const stops = page.getByRole("list", { name: "Sürecin durakları" }).getByRole("button"), h1 = page.getByRole("heading", { level: 1 });
    await expect(stops).toHaveCount(6);
    await expect(page.locator('.hero-stops [aria-pressed="true"]')).toContainText("etkinlik bu aşamada");
    const jury = stops.filter({ hasText: "Jüri" });
    await expect(async () => { await jury.click(); await expect(h1).toHaveText("Jüri oynasın", { timeout: 500 }); }).toPass();
    await expect(jury).toHaveAttribute("aria-pressed", "true");
    // Basılabilir olduğu söylenir; ilk basıştan sonra sıradaki durak kıpırdamayı bırakır.
    await expect(page.getByText("Bir aşamaya bas, dino seni oraya götürsün.")).toBeVisible();
    await expect(page.locator(".hero-stops")).toHaveAttribute("data-fresh", "false");
  });
});

test("açık/koyu düğmesi görünümü değiştirir ve tercih yenilemede korunur", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("intro", "1"));
  await page.goto("/");
  const html = page.locator("html");
  const background = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg").trim());
  const dark = await background();
  await expect(page.getByText("Yaza geç")).toBeVisible(); // ziyaretçi ikinci görünümü adından fark eder
  // Sunucuda çizilen düğme, sayfa etkileşime hazır olmadan tıklanırsa yanıt vermez; yalnızca mod hâlâ koyuyken yeniden tıklanır.
  await expect(async () => {
    if ((await html.getAttribute("data-mode")) === "dark") await page.getByRole("button", { name: "Açık / koyu görünüm" }).click();
    expect(await html.getAttribute("data-mode")).toBe("light");
  }).toPass();
  expect(await background()).not.toBe(dark);
  await expect(page.getByText("Geceye geç")).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "light");
});
