# Uygulama planı — genel kurallar (başka bir ajan/geliştirici için)

Bu klasör, kalan işleri **kod yazacak kişi için** ayrıntılandırır. Sırayla okunur: `00-GENEL` → dilim dosyaları. Bir dilimi bitirmeden sonrakine geçilmez.
Yeni oturumda önce: `CLAUDE.md`, `docs/KRITIK-NOTLAR.md`, `docs/JOURNAL.md`, `docs/ROADMAP.md`, `docs/TESTS.md`, `docs/ARCHITECTURE.md`; `.claude/skills/*` (özellikle `secure-endpoint`, `db-schema-migrations`, `write-tests`).

## 1. Çalışma sözleşmesi
- Dil: kullanıcıya/arayüze **Türkçe**; kod, tablo, sütun, dosya adı **İngilizce**. Yorumlar Türkçe ve "neden"i anlatır.
- **Dikey dilim:** şema+migrasyon → repo → servis (yetki+doğrulama+transaction+denetim) → action/route → UI → test → doküman. Yalnızca arayüzü olan özellik "bitti" sayılmaz.
- **PDF'te olmayan özellik ekleme.** Belirsizse bu planın "KARAR" kutusundaki varsayılanı kullan ve JOURNAL'a yaz; plana aykırı bir şeye ihtiyaç doğarsa dur ve kullanıcıya sor.
- Her dilim sonunda: `npx tsc --noEmit && npx eslint . && npx vitest run && npx next build` (+ e2e değiştiyse `npx playwright test --trace off`). Hepsi yeşil değilse commit yok.
- Küçük, anlamlı commit'ler; dal: `claude/affectionate-fermat-0k9u3f`; PR yalnızca istenirse. Commit sonu satırları sistemin verdiği `Co-Authored-By` / `Claude-Session` satırlarıdır.
- Dilim sonunda güncelle: `docs/JOURNAL.md` (girdi), `docs/KRITIK-NOTLAR.md` (biteni işaretle), `docs/TESTS.md` (kabul durumu), `docs/REQUIREMENTS.md`, `docs/ER.md` (mermaid), `docs/DEFENSE.md` (5 dk'lık savunma notu: ne, mimari, veri modeli, güvenlik, sınırlılık, canlı değişiklik provası).
- Gerçek öğrenci verisi **yok**. Seed/test yalnızca sentetik (`*@demo.example`, test DB `example.edu.tr`). Sır repoya girmez.

## 2. Kod tabanındaki yerleşik kalıplar (aynen sürdür)
| Konu | Kalıp |
|---|---|
| Katman | `src/app → modules/<m>/actions.ts → service.ts → repo.ts → db`. `components/` db'ye dokunmaz. Modül UI'ı `src/modules/<m>/ui/`. Modüller birbirinin **service**'ini çağırır, tablosuna/repo'suna dokunmaz. |
| Şema | `src/modules/<m>/schema.ts` (drizzle). `npm run db:generate` → üretilen SQL'i **gözden geçir**; tetikleyici/backfill/kısmi indeks gerekiyorsa SQL'i elle düzenle. `npm run db:migrate`. Migrasyon dosyası commit'lenir. |
| Yetki | `identity/authorization.ts`: saf `can(actor, action, resource)`, varsayılan RED. Yeni eylem = `Action` birliğine satır + `ROLE_ACTIONS` + `authorization.test.ts` satırı. Etkinlik kapsamlı eylemde `resource.eventId` zorunlu. |
| Servis imzası | `async fn(actor: Actor, eventId/…, input: unknown, clock: Clock = systemClock)`. Önce yetki, sonra Zod doğrulama (`.strict()`), sonra transaction. Hata: `AppError` (`lib/errors.ts`: validation/unauthenticated/forbidden/not_found/conflict/rate_limited). |
| IDOR | Kaynak kimliği istemciden gelirse sahiplik/etkinlik ilişkisi **kayıttan** doğrulanır; başkasının kaydı = **404** (var olmayan ile ayırt edilemez). |
| Denetim | `audit/service.ts: recordAudit(entry, x)` — yazma işlemiyle **aynı transaction**'da; PII/dosya adı/içerik kayda girmez; `audit_log` append-only (tetikleyici). |
| E-posta | `notifications/service.ts: enqueueEmail({to,template,payload}, clock, x)` — iş kaydıyla **aynı transaction**'da outbox'a; gönderim `processOutbox` (cron + `after()`), yeniden deneme var. Şablonlar `notifications/templates.ts`; şablon yalnızca etkinlik adı + bağlantı taşır (kişisel veri yok). |
| Zaman | Kod `new Date()` çağırmaz; `Clock` enjekte edilir (`lib/clock.ts`, testte `FakeClock`). Zamana bağlı kural **her istekte sunucu saatiyle** hesaplanır; cron yalnızca yan etki (e-posta, yükseltme) içindir — cron kaçsa kural bozulmaz. Saat dilimi: Türkiye sabit UTC+3 (`lib/datetime.ts`). |
| Ayar | Yapılandırılabilir her değer `events/settings-catalog.ts` `SETTINGS` kataloğuna girer; okuma `getSetting(eventId, key)`. **Kodda sabit eşik/oran/ücret/tarih yok.** Katalog şu an yalnızca `int` kabul ediyor → bkz. §4. |
| Eşzamanlılık | Kontenjan/tavan/tekil-sahiplik kuralları: `pg_advisory_xact_lock(hashtext('<alan>:'||…))` + DB kısıtı (UNIQUE / kısmi UNIQUE / CHECK / tetikleyici). Uygulama kontrolü tek başına yeterli sayılmaz. |
| Dosya | Yalnızca `files/service.ts` (`storeUpload`, `openFile`, `assertOwnedFile`, `deleteFile`); depolama `getStorage()` arkasında. İndirme: `/api/files/[id]` (yetki+`attachment`+`nosniff`+sandbox CSP). Yeni dosya amacı = `FILE_PURPOSES` + `REVIEWER_ACTION` satırı + CHECK migrasyonu. |
| Route handler | Next yalnızca server action'da Origin kontrol eder → route handler'da `lib/csrf.ts: assertSameOrigin` ilk iş; sonra oturum; sonra yetki; sonra boyut ön kontrolü. Hatalar `toPublicError`. Cron uçları `Bearer $CRON_SECRET`, `timingSafeEqual`, secret yoksa kapalı (`api/cron/outbox/route.ts`). |
| Form UI | `components/ui/{FormMessage,FormControls,useKeepForm}`; sunucu action'ı `useActionState`; hata sonrası alanlar korunur (`useKeepForm`). Metinler React ile kaçışlanır; `dangerouslySetInnerHTML` yasak. Tasarım: `dino-ui` skill'i, `docs/DESIGN.md`. |
| Sayfa yetkisi | Panel sayfaları `requireUser(next)` + servis katmanında `can`; yetkisiz = `notFound()`. Her sayfa `export const dynamic = "force-dynamic"`. |
| Testler | Vitest birim `src/**/*.test.ts`; entegrasyon `tests/integration/*.test.ts` (gerçek Postgres `gamejam_test`, testler arası TRUNCATE, `fileParallelism:false`); `tests/fixtures/*` yardımcıları; `MemoryStorage` + `__setStorageForTests`; Playwright `tests/e2e/*.spec.ts` (`PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`, `globalSetup` rate_limits temizler ve e2e'nin açtığı `e2e-jam-*` etkinlikleri arşive alır). Her kabul testi adında numara taşır: `it("kabul 02: …")`. |
| Liste sayfaları | Sayfalama zorunlu (sayfa başı 50, `limit/offset` + sabit sıralama), sorgu başına indeks; N+1 yok. |

## 3. Değişmez güvenlik kontrol listesi (her endpoint/action/sayfa)
1. Oturum var mı? 2. `can(actor, action, {eventId})` 3. Kaynak etkinliğe/kullanıcıya ait mi (IDOR→404)? 4. Girdi Zod `.strict()` ile doğrulandı mı (uzunluk, aralık, biçim)? 5. Durum geçişi izinli mi (§5)? 6. Zaman kuralı sunucu saatiyle mi? 7. Yazma + denetim + e-posta tek transaction mı? 8. Hız sınırı gerekir mi (`rate_limits` üzerinden `hit`)? 9. Hata mesajı iç ayrıntı sızdırıyor mu? 10. Yanıtta başkasının kişisel verisi var mı (öğrenci no, not ortalaması, telefon, transkript, puan, not)? 11. Test: yetkisiz, yabancı kaynak, çift gönderim.
Kişisel/özel alanlar (öğrenci no, GPA, telefon, transkript, değerlendirici notu, puan, ücret): yalnızca sahibi + açıkça yetkili rol okur; **liste/dışa aktarma/log/e-posta/audit içine sızmaz**.

## 4. Ortak altyapı değişiklikleri (ilk dilimde yapılır, sonra herkes kullanır)
**4.1 Ayar kataloğu türleri.** `SETTINGS` değerleri şu an `z.number`. Genişlet: her girdiye `kind: "int" | "enum" | "bool" | "json"`; `getSetting` türüne göre tipli döner (`SettingValue<K>`); DB'de `event_settings.value` `jsonb`'a taşınır (migrasyon: `text/int` → `to_jsonb`; mevcut değerler korunur). Yönetim ekranı türe göre girdi çizer (sayı, seçim listesi, onay kutusu). Testler: bilinmeyen anahtar reddedilir, enum dışı değer reddedilir, varsayılan döner.
**4.2 `can()` eylemleri** (yeni): `application.export`, `selection.run`, `selection.finalize`, `admission.publish`, `admission.manage`, `catalog.manage` (yalnızca sistem yöneticisi), `invite.respond` (kaynak sahibi; `ownerUserId` zorunlu). Faz 4+ eylemleri dilim dosyalarında.
**4.3 Cron uçları:** `/api/cron/{outbox,maintenance,github,admissions}` aynı kapı fonksiyonunu kullanır → `src/lib/cron-auth.ts: assertCronRequest(req)` olarak çıkar (mevcut `outbox` uçunu ona taşı, davranış aynı). `vercel.json`'da zamanlama günlük; sıklık gerektiren iş "istek anında hesapla" ile korunur (Hobby cron günde 1).
**4.4 Durum makinesi yardımcısı:** `src/lib/state-machine.ts: defineTransitions({ submitted: ["accepted","waitlisted",…] })` → `assertTransition(from,to)` `AppError("conflict")` fırlatır. Başvuru, davet, teslim, hakediş, sertifika buna uyar; her makinenin geçiş tablosu birim testle kilitlenir (izinli ve izinsiz geçişler).
**4.5 CSV yardımcısı:** `src/lib/csv.ts: toCsv(rows, columns)`: UTF-8 BOM, `;` ayırıcı (TR Excel), **CSV enjeksiyonu koruması** (`= + - @ \t \r` ile başlayan hücreye `'` öneki), tırnak/yeni satır kaçışı. Birim testli.
**4.6 Ortam:** `lib/env.ts`'e (hepsi isteğe bağlı, yoksa ilgili özellik "devre dışı" der, çökmez): `GITHUB_TOKEN`, `CRON_SECRET` (var), `GAME_ORIGIN`, `QR_SIGNING_SECRET`, `APP_ORIGIN`. `.env.example` güncellenir (sır yok).

## 5. Durum makineleri (tek yerde tanımlı)
- Başvuru `applications.status`: `submitted → accepted | waitlisted | rejected | withdrawn`; `accepted → declined | expired | withdrawn`; `waitlisted → accepted | rejected | withdrawn`. Terminal: `rejected, withdrawn, declined, expired` (yeniden başvuru aynı etkinlikte yok). Migrasyonla CHECK listesine `declined`, `expired` eklenir.
- Davet `admission_invites.status`: `pending → accepted | declined | expired | cancelled`.
- Seçim turu `selection_runs.status`: `draft → finalized`; `finalized → reopened(draft)` yalnızca sonuçlar yayınlanmadıysa.
- Diğer fazlar kendi dosyalarında.

## 6. Bitti tanımı (her dilim)
Şema+kısıtlar · servis+yetki · UI (boş/hata/yükleniyor durumları, klavye+kontrast, mobil) · birim+entegrasyon+gerekirse e2e · ilgili kabul testleri yeşil · IDOR/yetkisiz testi · denetim kaydı · dokümanlar güncel · savunma notu · typecheck+lint+test+build yeşil · push.

## 7. Açık kararlar ve varsayılanlar (kullanıcı değiştirmediyse bunları uygula)
| # | Konu | Varsayılan |
|---|---|---|
| K1 | Barındırma | Vercel + Neon + Blob + Resend; kod `FileStorage`/`GAME_ORIGIN` soyutlamasıyla her ikisine uyumlu. **Blob adaptörü ve oyun origin'i yazılmadan önce 0.5 günlük deney (spike): Blob kotası, ayrı origin sandbox, `Content-Type` kontrolü.** |
| K2 | Sınıf dengesi | Karma dağılım (eşit + orantılı), `α=0.5` — bkz. `02-dilim-3.3-secim.md` §5 |
| K3 | Uzatmalı öğrenci (grade ≥ 5) | Varsayılan **ele** (`exclude`), organizatör gerekçeyle geçersiz kılabilir |
| K4 | Davet süresi | 5 gün; dolunca yedekten otomatik yükseltme, **aynı sınıftan öncelikli** |
| K5 | Halk oyu | Yalnızca giriş yapmış, etkinlikte rolü olan hesaplar; etkinlik başına 1 oy; kendi takımına oy yok |
| K6 | Süre uzatma | Etkinlik geneli tek `extended_deadline` (denetimli) |
| K7 | Yetersiz tasarımcı | Tutarsız takım üretme; organizatöre net hata |
| K8 | Sertifika koşulu | Devam oranı ≥ `attendance.min_rate`; teslim koşulu ayar (`certificate.require_submission`, varsayılan kapalı) |
| K9 | Transkript metin çıkarma | **Yapılmaz** (PDF istemiyor; yalnızca yetkili insan incelemesi) |
| K10 | Portfolyo | Otomatik taranmaz; değerlendirici 0–max puan verir; bağlantı yalnızca https ve tıklanabilir gösterilir |
