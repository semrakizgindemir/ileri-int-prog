import { expect, test, type Page } from "@playwright/test";

const PASSWORD = "Demo-Parola-2027!";

async function loginOk(page: Page, email: string) {
  await page.goto("/giris");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Parola").fill(PASSWORD);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL(/\/panel$/);
}

/** Temel WCAG 2.1 AA yapısal erişilebilirlik ve mobil taşma kontrolü. */
async function assertAccessiblePage(page: Page, routeLabel: string) {
  const audit = await page.evaluate(() => {
    const lang = document.documentElement.getAttribute("lang");
    const h1Count = document.querySelectorAll("h1").length;
    const hasLandmark = Boolean(document.querySelector("main, header"));
    const overflowPx = document.documentElement.scrollWidth - window.innerWidth;

    const missingAlt = Array.from(document.querySelectorAll("img"))
      .filter((img) => img.offsetParent !== null)
      .filter((img) => !img.getAttribute("alt")?.trim())
      .map((img) => img.getAttribute("src") ?? "img");

    const unlabeledControls = Array.from(document.querySelectorAll<HTMLElement>("input, select, textarea"))
      .filter((el) => {
        if (el instanceof HTMLInputElement && (el.type === "hidden" || el.type === "submit")) return false;
        if (el.offsetParent === null) return false;
        const hasLabel = (el as HTMLInputElement).labels && (el as HTMLInputElement).labels!.length > 0;
        const hasAria = Boolean(el.getAttribute("aria-label") || el.getAttribute("aria-labelledby"));
        const hasPlaceholder = Boolean(el.getAttribute("placeholder"));
        return !hasLabel && !hasAria && !hasPlaceholder;
      })
      .map((el) => el.getAttribute("name") || el.tagName);

    return { lang, h1Count, hasLandmark, overflowPx, missingAlt, unlabeledControls };
  });

  expect(audit.lang, `${routeLabel}: html lang`).toBe("tr");
  expect(audit.h1Count, `${routeLabel}: h1 count`).toBeGreaterThanOrEqual(1);
  expect(audit.hasLandmark, `${routeLabel}: landmark`).toBe(true);
  expect(audit.overflowPx, `${routeLabel}: horizontal overflow`).toBeLessThanOrEqual(4);
  expect(audit.missingAlt, `${routeLabel}: img alt`).toEqual([]);
  expect(audit.unlabeledControls, `${routeLabel}: unlabeled form controls`).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("intro", "1"));
});

test("Faz 9.1 — Nonce'lu CSP: her istekte taze nonce üretilir ve nonce'suz satır içi betik engellenir", async ({ page }) => {
  const r1 = await page.request.get("/");
  const r2 = await page.request.get("/");
  const csp1 = r1.headers()["content-security-policy"] ?? "";
  const csp2 = r2.headers()["content-security-policy"] ?? "";

  expect(csp1).toContain("script-src 'self' 'nonce-");
  expect(csp1).toContain("'strict-dynamic'");
  expect(csp1).toContain("frame-ancestors 'none'");
  expect(csp1).toContain("object-src 'none'");
  if (process.env.CI) {
    expect(csp1).not.toContain("'unsafe-eval'");
  }

  const m1 = csp1.match(/'nonce-([^']+)'/);
  const m2 = csp2.match(/'nonce-([^']+)'/);
  expect(m1?.[1]).toBeTruthy();
  expect(m2?.[1]).toBeTruthy();
  expect(m1![1]).not.toBe(m2![1]); // Her istekte benzersiz kriptografik nonce

  // HTML çıktısındaki inline init betiği yanıt başlığındaki nonce değerini taşır
  const html = await r1.text();
  expect(html).toContain(`nonce="${m1![1]}"`);

  // Nonce'suz satır içi olay işleyicisi (XSS vektörü) CSP tarafından tarayıcıda engellenir
  await page.goto("/giris");
  const blocked = await page.evaluate(
    () =>
      new Promise<{ blocked: boolean; pwned: boolean }>((resolve) => {
        let violated = false;
        const onViolation = () => {
          violated = true;
        };
        document.addEventListener("securitypolicyviolation", onViolation, { once: true });
        const host = document.createElement("div");
        host.innerHTML = `<img src="/nonexistent-csp-probe" onerror="window.__csp_pwn = true">`;
        document.body.appendChild(host);
        setTimeout(() => {
          resolve({ blocked: violated, pwned: Boolean((window as unknown as { __csp_pwn?: boolean }).__csp_pwn) });
        }, 250);
      }),
  );
  expect(blocked.pwned).toBe(false);
  expect(blocked.blocked).toBe(true);
});

test("Faz 9.2 — Mobil görünüm (390×844), klavye gezintisi, reduced-motion ve erişilebilirlik denetimi", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });

  // Herkese açık sayfalar
  for (const route of ["/", "/giris", "/arsiv", "/arsiv/game-jam-2026"]) {
    const res = await page.goto(route);
    expect(res?.status(), route).toBe(200);
    await assertAccessiblePage(page, route);
  }

  // Klavye Tab gezintisi: giriş formunda odak görünür öğeye geçer
  await page.goto("/giris");
  await page.keyboard.press("Tab");
  const focusedTag = await page.evaluate(() => document.activeElement?.tagName ?? "");
  expect(["A", "BUTTON", "INPUT"]).toContain(focusedTag);

  // Katılımcı mobil yoklama sayfası (?qr= parametresi otomatik doldurulur, taşma yok)
  await loginOk(page, "katilimci@demo.example");
  await page.goto("/panel/etkinlik/game-jam-kamp-2026/yoklama?qr=DEMO-QR-123");
  await assertAccessiblePage(page, "mobile:/yoklama");
  await expect(page.getByLabel("QR yoklama kodu")).toHaveValue("DEMO-QR-123");
});

test("Faz 9.2 — Uçtan uca kamp/jam/jüri/QR/sertifika/arşiv akışı ve arşivde kişisel veri sızmaması", async ({ page }) => {
  // 1) Organizatör: QR kod üretimi (gerçek SVG), özet raporu ve jüri ilerleme matrisi
  await loginOk(page, "organizator@demo.example");
  await page.goto("/panel/etkinlik/game-jam-kamp-2026/yoklama");
  await page.getByRole("button", { name: "Süreli QR kodu üret" }).click();
  await expect(page.locator('svg[role="img"][aria-label*="QR"]')).toBeVisible();

  await page.goto("/panel/etkinlik/game-jam-kamp-2026/juri");
  await expect(page.getByRole("heading", { name: /Jüri atamaları ve ilerleme matrisi/ })).toBeVisible();

  await page.goto("/panel/etkinlik/game-jam-kamp-2026/jam");
  await expect(page.getByRole("heading", { name: /Tüm takımların ilerleme özeti/ })).toBeVisible();

  await page.goto("/panel/etkinlik/game-jam-kamp-2026/ozet");
  await expect(page.getByRole("heading", { name: "Fakülte dağılımı" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Yıllar arası karşılaştırma" })).toBeVisible();

  // 2) Katılımcı: oyun önizleme + sonuç sonrası jüri geri bildirimi + sertifika PDF indirme
  await page.context().clearCookies();
  await loginOk(page, "katilimci@demo.example");
  await page.goto("/panel/etkinlik/game-jam-kamp-2026/oyun");
  await page.getByRole("button", { name: /sürümünü test et/ }).click();
  // Oyun ayrı kökenden (GAME_ORIGIN) gerçekten yüklenir ve çizer
  await expect(page.frameLocator('iframe[title$="Önizleme"]').locator("canvas")).toBeVisible();

  await page.goto("/panel/etkinlik/game-jam-2026/sertifikalar");
  const pdfHref = await page.locator('a[href^="/api/certificates/"]').first().getAttribute("href");
  if (pdfHref) {
    const pdfRes = await page.request.get(pdfHref);
    expect(pdfRes.status()).toBe(200);
    expect(pdfRes.headers()["content-type"]).toContain("application/pdf");
    const body = await pdfRes.body();
    expect(body.subarray(0, 8).toString("utf8")).toContain("%PDF-1.4");
  }

  // 3) Arşiv sayfası kişisel veri (e-posta) sızdırmaz
  await page.context().clearCookies();
  await page.goto("/arsiv/game-jam-2026");
  const text = await page.locator("body").innerText();
  expect(text).not.toContain("@demo.example");
});
