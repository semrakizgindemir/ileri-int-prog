# Test raporu — 2026-12-23

> **Yenileme, 2027-01-01** (yerel, üretim derlemesi): tip ve stil denetimi 0 hata ve 0 uyarı, birim 97/97, bütünleşik 140/140, uçtan uca 38/38 (Chrome). Erişilebilirlik (axe, WCAG 2.2 AA): 49 adres, iki tema, 1440 ve 390 piksel, ihlal yok. Ayrıca yedi rolle Safari motorunda (WebKit) düğme taraması ve pencere formları elle denendi. Aşağıdaki tablo 23 Aralık ölçümüdür.

Ortam: yerel kap, Node 22, PostgreSQL 16, Chromium (Playwright). Veriler sentetiktir. Aynı adımlar `.github/workflows/ci.yml` içinde de koşar.

| Denetim | Komut | Sonuç |
|---|---|---|
| Tip denetimi | `npm run typecheck` | hata yok |
| Stil denetimi | `npm run lint` | 0 hata, 4 uyarı (görsellerde `<img>` kullanımı ve gereksiz bir yorum) |
| Birim + entegrasyon | `npm test` | 39 dosya, **209/209** geçti |
| Uçtan uca (üretim derlemesi) | `CI=1 npm run build && CI=1 npm run e2e` | **31/31** geçti |
| Kabul testleri | `npx tsx scripts/check-acceptance.ts` | **24/24** |
| Performans | `npm run test:perf` | 2/2 geçti (ölçümler: `PERF.md`) |
| Üretim bağımlılıkları | `npm audit --omit=dev` | 0 açık |
| Tüm bağımlılıklar | `npm audit` | geliştirme araçlarında 7 uyarı (5 orta, 2 kritik: `vitest`, `tinypool`; diğerleri `drizzle-kit`/`esbuild`). Üretime gitmez; giderilmesi ana sürüm yükseltmesi ister |
| Yedek / geri yükleme | `scripts/backup.sh`, `restore.sh` | denendi, satır sayıları ve dosyalar aynı (`DEPLOY.md`) |

## Kapsam
- Yetki: rol × eylem tablosu, başka etkinlik/sahip erişimi (IDOR), oturumsuz erişim.
- İş kuralı ve eş zamanlılık: kontenjan, mükerrer başvuru/yoklama/oy, onaylı kayıt kilidi, ekipman stoğu.
- Dosya güvenliği: sahte tür, zararlı PDF, zip bombası, yol geçişi, boyut sınırı.
- Arayüz: başvuru akışı, rol izolasyonu, mobil görünüm, klavye, hareket azaltma, açık/koyu.

## Elle / henüz denenmeyenler
- Canlı HTTPS dağıtımı ve gerçek SMTP sağlayıcısı.
- Gerçek Godot/Unity web çıktısı.
- Ekran okuyucuyla ve gerçek telefonda deneme yapılmadı; erişilebilirlik taraması proje testlerinin dışında, elle çalıştırıldı.
- Yeni eklenen görev/öğün/etiket formlarının tamamı tarayıcı testinde tıklanmıyor (servis testleri ve gözle kontrol).
