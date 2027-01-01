import { expect, test } from "@playwright/test";

// Ön koşul: `npm run db:migrate && npm run db:seed` (sentetik demo hesapları).
const PASSWORD = "Demo-Parola-2027!";

async function login(page: import("@playwright/test").Page, email: string, password = PASSWORD) {
  await page.goto("/giris");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Parola").fill(password);
  await page.getByRole("button", { name: "Giriş yap" }).click();
}

/** Başarılı girişin tamamlanmasını (çerez + yönlendirme) bekler. */
async function loginOk(page: import("@playwright/test").Page, email: string) {
  await login(page, email);
  await page.waitForURL(/\/panel$/);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("intro", "1")); // açılış animasyonunu atla
});

test("oturumsuz kullanıcı panelden girişe yönlendirilir", async ({ page }) => {
  await page.goto("/panel");
  await expect(page).toHaveURL(/\/giris/);
});

test("yanlış parola genel hata gösterir, hesap varlığı sızmaz", async ({ page }) => {
  await login(page, "katilimci@demo.example", "yanlis-parola-1");
  await expect(page.locator("form [role=alert]")).toHaveText("E-posta veya parola hatalı.");
  await expect(page.getByLabel("E-posta")).not.toHaveValue(""); // yazılan adres silinmez
  await login(page, "yok@demo.example", "yanlis-parola-1");
  await expect(page.locator("form [role=alert]")).toHaveText("E-posta veya parola hatalı.");
});

test("katılımcı girer, kendi etkinliklerini görür, çerez HttpOnly, çıkış oturumu kapatır", async ({ page, context }) => {
  await login(page, "katilimci@demo.example");
  await expect(page).toHaveURL(/\/panel$/);
  await expect(page.getByRole("heading", { name: /Merhaba, Kaan/ })).toBeVisible();
  await expect(page.locator('a[href="/panel/etkinlik/game-jam-kamp-2026"]')).toBeVisible();

  // e2e yerel http adresinde koşar; canlıdaki __Host-session kuralı cookie.test.ts'te.
  const sessionCookie = async () => (await context.cookies()).find((c) => c.name === "session");
  const cookie = await sessionCookie();
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe("Lax");

  await page.getByRole("button", { name: "Çıkış" }).click();
  await expect(page).toHaveURL(/\/giris/);
  expect(await sessionCookie()).toBeUndefined(); // çerez tarayıcıdan da silinir
  await page.goto("/panel");
  await expect(page).toHaveURL(/\/giris/); // eski oturum çerezi artık geçersiz
});

test("kabul 07: rolü olmayan kullanıcı etkinlik paneline giremez; var olmayan etkinlikten ayırt edilemez (404)", async ({ page }) => {
  await loginOk(page, "yabanci@demo.example");
  const forbidden = await page.goto("/panel/etkinlik/game-jam-2027");
  const missing = await page.goto("/panel/etkinlik/yok-boyle-bir-etkinlik");
  expect(forbidden?.status()).toBe(404);
  expect(missing?.status()).toBe(404); // aynı yanıt: etkinliğin varlığı sızmaz
});

test("kabul 07: etkinlikte rolü olan kullanıcı paneline girer", async ({ page }) => {
  await loginOk(page, "katilimci@demo.example");
  const ok = await page.goto("/panel/etkinlik/game-jam-kamp-2026");
  expect(ok?.status()).toBe(200);
  await expect(page.getByRole("navigation", { name: "Etkinlik menüsü" }).getByRole("link", { name: "Şimdi" })).toHaveAttribute("aria-current", "page");
});

test("açık yönlendirme (open redirect) engellenir", async ({ page }) => {
  await page.goto("/giris?next=//evil.example");
  await page.getByLabel("E-posta").fill("katilimci@demo.example");
  await page.getByLabel("Parola").fill(PASSWORD);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page).toHaveURL(/localhost:3000\/panel$/);
});

test("parola sıfırlama isteği hesap varlığını sızdırmaz (aynı yanıt)", async ({ page }) => {
  const msgs: string[] = [];
  for (const email of ["katilimci@demo.example", "yok@demo.example"]) {
    await page.goto("/sifre-sifirla");
    await page.getByLabel("E-posta").fill(email);
    await page.getByRole("button", { name: "Bağlantı gönder" }).click();
    msgs.push((await page.getByRole("status").textContent()) ?? "");
  }
  expect(msgs[0]).toBe(msgs[1]);
  expect(msgs[0]).toContain("varsa");
});

test("geçersiz sıfırlama jetonu genel hata verir", async ({ page }) => {
  await page.goto("/sifre-sifirla/gecersiz-jeton");
  await page.getByLabel("Yeni parola (en az 10 karakter)").fill("Yeni-Parola-12345");
  await page.getByLabel("Yeni parola (tekrar)").fill("Yeni-Parola-12345");
  await page.getByRole("button", { name: "Parolayı kaydet" }).click();
  await expect(page.locator("form [role=alert]")).toBeVisible();
  await expect(page).toHaveURL(/sifre-sifirla\/gecersiz-jeton/);
});

test("Hesabım sayfası girişsiz erişilemez; girişli kullanıcı profilini görür", async ({ page }) => {
  await page.goto("/panel/hesap");
  await expect(page).toHaveURL(/\/giris/);
  await loginOk(page, "katilimci@demo.example");
  await page.goto("/panel/hesap");
  await expect(page.getByRole("heading", { name: "Hesabım" })).toBeVisible();
  await expect(page.getByText("katilimci@demo.example")).toBeVisible();
});

test("yönetim sayfası yalnızca sistem yöneticisine açık (diğerleri 404)", async ({ page }) => {
  await loginOk(page, "organizator@demo.example");
  expect((await page.goto("/panel/yonetim/kullanicilar"))?.status()).toBe(404);
  expect((await page.request.get("/panel/yonetim/denetim")).status()).toBe(404);
  expect((await page.request.get("/panel/yonetim/eposta")).status()).toBe(404);
  await page.context().clearCookies();
  await loginOk(page, "admin@demo.example");
  await page.goto("/panel/yonetim/kullanicilar");
  await expect(page.getByRole("heading", { name: "Kullanıcılar" })).toBeVisible();
  await expect(page.getByText("katilimci@demo.example")).toBeVisible();
  expect((await page.request.get("/panel/yonetim/denetim")).status()).toBe(200);
  expect((await page.request.get("/panel/yonetim/eposta")).status()).toBe(200);
});

test("üyeler sayfası: organizatör görür, katılımcı için 404", async ({ page }) => {
  await loginOk(page, "katilimci@demo.example");
  expect((await page.goto("/panel/etkinlik/game-jam-kamp-2026/uyeler"))?.status()).toBe(404);
  await page.context().clearCookies();
  await loginOk(page, "organizator@demo.example");
  await page.goto("/panel/etkinlik/game-jam-kamp-2026/uyeler");
  await expect(page.getByRole("heading", { name: "Üyeler ve roller" })).toBeVisible();
  await expect(page.getByText("katilimci@demo.example")).toBeVisible();
});

test("rol izolasyonu: her rol yalnızca kendi modüllerini açar, ilgisiz modüller 404 döner", async ({ page }) => {
  test.setTimeout(120_000); // geliştirme modunda ilk derleme ~40 istek; üretimde 5 sn
  const base = "/panel/etkinlik/game-jam-kamp-2026";
  const statusOf = async (p: string) => (await page.request.get(`${base}/${p}`)).status();

  // Jüri: yalnızca juri & sertifikalar açık; eğitim, yoklama, takım, jam, oyun, medya, bütçe, duyuru 404
  await loginOk(page, "juri@demo.example");
  expect(await statusOf("juri")).toBe(200);
  expect(await statusOf("sertifikalar")).toBe(200);
  for (const p of ["egitim", "yoklama", "yaratici", "takimlar", "jam", "oyun", "medya", "ucretler", "butce", "duyurular", "basvurular"]) {
    expect(await statusOf(p), `jury:${p}`).toBe(404);
  }

  // Eğitmen: eğitim, yoklama, ücretler, jam (destek), medya, sertifikalar açık; takım, oyun, jüri, yaratıcı, bütçe 404
  await page.context().clearCookies();
  await loginOk(page, "egitmen@demo.example");
  for (const p of ["egitim", "yoklama", "ucretler", "jam", "medya", "sertifikalar"]) {
    expect(await statusOf(p), `inst:${p}`).toBe(200);
  }
  for (const p of ["takimlar", "oyun", "juri", "yaratici", "butce", "duyurular", "basvurular"]) {
    expect(await statusOf(p), `inst:${p}`).toBe(404);
  }

  // Katılımcı: eğitim, yoklama, yaratıcı, takımlar, jam, oyun, medya, sertifikalar açık; jüri, ücretler, bütçe, duyuru, başvurular 404
  await page.context().clearCookies();
  await loginOk(page, "katilimci@demo.example");
  for (const p of ["egitim", "yoklama", "yaratici", "takimlar", "jam", "oyun", "medya", "sertifikalar"]) {
    expect(await statusOf(p), `part:${p}`).toBe(200);
  }
  for (const p of ["juri", "ucretler", "butce", "duyurular", "basvurular"]) {
    expect(await statusOf(p), `part:${p}`).toBe(404);
  }

  // Organizatör: tüm etkinlik yönetim modülleri (bütçe, duyuru, sertifika, medya, jüri, özet) ve özet CSV açık
  await page.context().clearCookies();
  await loginOk(page, "organizator@demo.example");
  for (const p of ["ozet", "basvurular", "kabul", "egitim", "yoklama", "ucretler", "takimlar", "jam", "oyun", "juri", "duyurular", "medya", "sertifikalar", "butce"]) {
    expect(await statusOf(p), `org:${p}`).toBe(200);
  }
  const csvRes = await page.request.get("/api/events/game-jam-kamp-2026/reports/export");
  expect(csvRes.status()).toBe(200);
  expect(csvRes.headers()["content-type"]).toContain("text/csv");
});
