import { expect, test } from "@playwright/test";

test.describe("landing v2: cam açılışı, oynanabilir hero, süreç parkuru", () => {
  test("açılış her tam yüklemede oynar, 'Atla' ile geçilir ve hero metni belirir", async ({ page }) => {
    await page.goto("/");
    const fx = page.locator("canvas.intro-fx");
    await expect(fx).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("opacity", "0");
    await page.getByRole("button", { name: /Atla/ }).click({ timeout: 10_000 });
    await expect(fx).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("opacity", "1");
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

  test("hero oyunu: boşluk başlatır, engele çarpınca GAME OVER, boşluk yeniden başlatır; duraklatılabilir", async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem("intro", "1"));
    await page.goto("/");
    const hint = page.locator(".hero-hint"), over = page.locator(".hero-over");
    await expect(hint).toBeVisible();
    await page.keyboard.press("Space");
    await expect(hint).toBeHidden();
    await expect(over).toBeVisible({ timeout: 30_000 }); // zıplamayan dino ilk ağaca çarpar
    await expect(over).toContainText("GAME OVER");
    await page.waitForTimeout(500);
    await page.keyboard.press("Space");
    await expect(over).toBeHidden();

    const pause = page.getByRole("button", { name: /Oyun:/ });
    await pause.click();
    await expect(pause).toHaveAttribute("aria-pressed", "true");
    await pause.click();
    await expect(pause).toHaveAttribute("aria-pressed", "false");
  });

  test("oyun tuşları form alanlarını bozmaz (input içinde boşluk yazılır)", async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem("intro", "1"));
    await page.goto("/giris");
    await page.getByLabel("E-posta").fill("a b");
    await expect(page.getByLabel("E-posta")).toHaveValue("a b");
  });

  test("süreç parkuru: 6 durak DOM'da, kaydırdıkça ayrıntı değişir", async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem("intro", "1"));
    await page.goto("/");
    await expect(page.locator("#surec .stops li")).toHaveCount(6);
    await page.evaluate(() => {
      const s = document.querySelector("#surec") as HTMLElement;
      window.scrollTo(0, s.offsetTop + (s.offsetHeight - innerHeight) * 0.99);
    });
    await expect(page.locator(".stop-detail h3")).toContainText("ARŞİV", { timeout: 10_000 });
  });
});

test("açık/koyu düğmesi görünümü değiştirir ve tercih yenilemede korunur", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("intro", "1"));
  await page.goto("/");
  const html = page.locator("html");
  const background = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg").trim());
  const dark = await background();
  // Sunucuda çizilen düğme, sayfa etkileşime hazır olmadan tıklanırsa yanıt vermez; yalnızca mod hâlâ koyuyken yeniden tıklanır.
  await expect(async () => {
    if ((await html.getAttribute("data-mode")) === "dark") await page.getByRole("button", { name: "Açık / koyu görünüm" }).click();
    expect(await html.getAttribute("data-mode")).toBe("light");
  }).toPass();
  expect(await background()).not.toBe(dark);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "light");
});
