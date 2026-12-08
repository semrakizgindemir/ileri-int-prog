# Kritik kabul testleri (PDF 26)

PDF testleri aralık hâlinde verir (01–04, 05–09, 10–13, 14–18, 19–24); her aralıktaki cümleleri sırayla ayrı teste böldük. Her test, adında numarası olan otomatik bir testtir: `it("kabul 02: …")` (bkz. `.claude/skills/write-tests`).

Durum: ⬜ yok · 🟡 yazıldı/başarısız · ✅ geçiyor.

| # | Beklenen davranış | Modül | Durum | Test dosyası |
|---|---|---|---|---|
| 01 | Mükerrer başvuru engellenir | applications | ✅ | `tests/integration/applications.test.ts` (çift tıklama + aynı öğrenci no; DB UNIQUE), `tests/e2e/applications.spec.ts` |
| 02 | Son kontenjan için iki eş zamanlı kabul kotayı aşmaz | admissions | ✅ | `tests/integration/admissions.test.ts` (kabul 02; kategori bazlı `pg_advisory_xact_lock`) |
| 03 | Önceki ret tanınır ve önceliklendirilir | selection | ✅ | `tests/integration/selection.test.ts` (kabul 03; önceki etkinlik reddi tespiti + bonus + sıralama) |
| 04 | E-posta hatasında kabul kaydı korunur ve tekrar gönderilir | admissions, notifications | ✅ | `tests/integration/admissions.test.ts` (kabul 04; aynı transaction outbox + yeniden deneme) |
| 05 | Geçici kimlik bilgisi yeniden kullanılamaz | identity | ✅ | `tests/integration/identity.test.ts` (kabul 05; paralel tüketim dahil) |
| 06 | Başkasının transkriptine erişim engellenir | files, identity | ✅ | `tests/integration/files.test.ts` (servis), `tests/e2e/applications.spec.ts` (HTTP: sahip/organizatör 200, yabancı/oturumsuz 404, başlıklar) |
| 07 | Yetkisiz etkinliğe erişim engellenir | identity | ✅ | `tests/integration/identity.test.ts`, `tests/e2e/auth.spec.ts` (404, var olmayandan ayırt edilemez) |
| 08 | Süresi dolmuş QR ile yoklama reddedilir | attendance | ✅ | `tests/integration/camp.test.ts` (kabul 08; imzalı kısa ömürlü QR + süre aşımı & tahrifat reddi) |
| 09 | Mükerrer yoklama reddedilir | attendance | ✅ | `tests/integration/camp.test.ts` (kabul 09; eş zamanlı QR taraması + DB UNIQUE) |
| 10 | Yetersiz tasarımcıyla tutarsız takım üretilmez | teams | ✅ | `src/modules/teams/algorithm.test.ts` (500 senaryo), `tests/integration/faz5-jam.test.ts` (kabul 10) |
| 11 | Yarışma teması erken okunamaz | jam | ✅ | `tests/integration/faz5-jam.test.ts` (kabul 11; `reveal_at` öncesi null, organizatör önizlemesi denetlenir) |
| 12 | Ayrılan üyenin yetkileri güncellenir | teams, identity | ✅ | `tests/integration/faz5-jam.test.ts` (kabul 12; aynı oturumla görev/devlog/teslim anında 404) |
| 13 | Süre sonrası teslim engellenir | submissions | ✅ | `tests/integration/faz5-jam.test.ts` (kabul 13; `effectiveDeadline` sonrası conflict, uzatma açar) |
| 14 | Başka jürinin puanı değiştirilemez | judging | ✅ | `tests/integration/judging.test.ts` (kabul 14; servis 404 + onaylı puan DB tetikleyici kilidi) |
| 15 | Hatalı ağırlıklar reddedilir | judging | ✅ | `tests/integration/judging.test.ts` (kabul 15; toplam=100 doğrulaması + kilitli set DB tetikleyicisi) |
| 16 | Onaylı hakediş korunur | payroll | ✅ | `tests/integration/camp.test.ts` (kabul 16; onaylı kayıt doğrudan güncellenemez) |
| 17 | Süre düzeltmesi denetlenir (kayıt altına alınır) | payroll, audit | ✅ | `tests/integration/camp.test.ts` (kabul 17; `payroll_adjustments` + `audit_log`) |
| 18 | Başka kişinin ücreti okunamaz | payroll | ✅ | `tests/integration/camp.test.ts` (kabul 18; eğitmen yalnız kendi hakedişini okur, başkasınınki 404) |
| 19 | Zararlı/izinsiz dosya reddedilir | files | ✅ | `inspect.test.ts`, `files.test.ts`, `applications.spec.ts` (HTTP: exe, PDF-JS, çift uzantı, 11 MB, CSRF, oturumsuz) |
| 20 | Yeni görsel tema eski etkinliği etkilemez | events, archive | ✅ | `tests/integration/events.test.ts`, `tests/integration/event-content.test.ts`, `tests/integration/faz7-8.test.ts` (kabul 20; arşiv tema sürümü sabitlenir, eski tema değişmez, PII sızmaz) |
| 21 | GitHub kesintisinde sistem çalışır | selection, jam | ✅ | `tests/integration/selection.test.ts` (kabul 21; hata kaydı + yeniden deneme + ana akış düşmez) |
| 22 | İptal edilen belge geçersizdir | certificates | ✅ | `tests/integration/faz7-8.test.ts` (kabul 22; QR doğrulama anında GEÇERSİZ + PDF damgalı) |
| 23 | HTML5 oyun izole ortamda çalışır | submissions | ✅ | `src/modules/submissions/html5-zip.test.ts`, `tests/integration/faz5-jam.test.ts` (kabul 23; `GAME_ORIGIN` proxy + sandbox CSP `allow-same-origin` yok) |
| 24 | Eş zamanlı oylar tutarlı kalır | judging | ✅ | `tests/integration/judging.test.ts` (kabul 24; 10 paralel mükerrer → 1, 20 paralel seçmen → 20; sayaçsız COUNT) |

## Test raporu
CI her çalıştırmada rapor üretir (Faz 9'da `docs/TEST-REPORT.md` olarak özetlenir).
