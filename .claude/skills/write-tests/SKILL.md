---
name: write-tests
description: Test yazarken veya bir özelliğin test kapsamını planlarken kullan. Vitest birim/entegrasyon, Playwright E2E, sentetik veri, eş zamanlılık ve güvenlik (IDOR, yetki) testleri; 24 kritik kabul testinin eşlemesi. "Test yaz", "kabul testi", "e2e" isteklerinde tetiklenir.
---

# Test stratejisi (PDF 25–26, 10 puan)

## Katmanlar
| Tür | Nerede | Ne test eder |
|---|---|---|
| Birim | `src/modules/<alan>/*.test.ts` | Saf iş kuralları: takım dengeleme, hakediş hesabı, puan/tie-break, Zod şemaları |
| Entegrasyon | `tests/integration/` | Gerçek Postgres'e karşı servis/repo: kısıtlar, transaction, kontenjan, yetki |
| E2E | `tests/e2e/` | Playwright: başvur→kabul→giriş, yoklama, teslim, oylama; rol bazlı akışlar |
| Performans | `tests/perf/` | Sayfalama/sorgu süresi, eş zamanlı başvuru/teslim yükü (ölçümlü, raporlu) |

Komutlar: `npm test` (birim+entegrasyon), `npm run e2e`. Playwright'ı `--trace off` ile çalıştır (script zaten ekliyor).

## Kurallar
- **Her kabul testi için ayrı, adı numaralı test:** `it("kabul 03: son kontenjan için iki eş zamanlı kabul kotayı aşmaz", …)`. Eşleme `docs/TESTS.md`'de; durumu orada güncelle.
- **Her özellik için** en az: 1 mutlu yol + 1 doğrulama hatası + 1 yetkisiz erişim + 1 istisna/iş kuralı ihlali.
- **Güvenlik testleri:** başkasının kaynağı (IDOR), rolsüz erişim, süresi dolmuş/tekrar kullanılmış jeton, zararlı dosya, CSRF'siz istek.
- **Eş zamanlılık:** `Promise.all` ile paralel istek at; sonucu **veritabanından** doğrula (kota aşılmadı, tek kayıt var, oy tutarlı).
- **Zaman:** `clock` enjeksiyonu ile (süre dolumu, son tarih, QR geçerlilik); gerçek bekleme yok.
- **Veri:** Yalnızca sentetik (`tests/fixtures/` + `db/seed/`). Gerçek öğrenci verisi yok. Her entegrasyon testi kendi izole şemasını/transaction'ını kullanır, birbirine bağımlı değildir.
- **Tekrarlanabilir:** Rastgelelik (takım ataması) tohumla verilir; test raporu CI'da üretilir.
- Bir test, davranışı doğrulamıyorsa (sadece "hata atmadı") yazma; sahte yeşil istemiyoruz.

## 24 kabul testi (özet; ayrıntı docs/TESTS.md)
01–04 başvuru/kabul/e-posta · 05–09 kimlik/erişim/QR · 10–13 takım/tema/teslim · 14–18 jüri/hakediş/ücret · 19–24 dosya/tema/GitHub kesintisi/sertifika/HTML5/oy tutarlılığı.
