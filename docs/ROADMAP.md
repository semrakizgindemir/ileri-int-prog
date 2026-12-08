# Yol Haritası

Kaynak: `Game_Jam_Donem_Projesi.pdf` (bölüm numaraları PDF'teki maddelerdir).
Puanlama: Fonksiyonel 30 · Mimari 15 · Güvenlik 20 · UI/UX 10 · Test 10 · Git/Doküman/Canlı 5 · Savunma 10.

> **Kritik kural (PDF s.7):** Yalnızca arayüzü hazır, çalışmayan veya sahte işlevli özellik "tamamlanmış" sayılmaz.
> Güvenlik açığı olan modül tam puan almaz. Bu yüzden her faz **dikey dilim** (DB → iş mantığı → API → UI → test) olarak bitirilir.

## Teknoloji kararı

| Katman | Seçim | Gerekçe (savunma için) |
|---|---|---|
| Çatı | Next.js 16 (App Router) + React 19 | SSR, route handler, tek repo |
| Dil | TypeScript strict | PDF 21: tip güvenliği |
| Veritabanı | PostgreSQL 16 | FK, CHECK, UNIQUE, partial index, transaction, `SELECT … FOR UPDATE` |
| ORM / migrasyon | Drizzle ORM + drizzle-kit | SQL'e yakın, kısıtlar şemada görünür, migrasyon dosyaları SQL |
| Doğrulama | Zod (istemci + sunucu ortak şema) | PDF 23 |
| Stil / animasyon | Tailwind 4, `motion`, canvas | Bkz. `DESIGN.md` |
| Test | Vitest (birim/entegrasyon), Playwright (E2E) | PDF 25–26 |
| Yerel altyapı | docker-compose: Postgres + Mailpit | E-posta akışları test edilebilir |

Kararlar:
- **Kimlik doğrulama:** Auth.js'in parola girişi veritabanı oturumu/iptali sunmadığı için kendi ince oturum katmanımız (argon2, DB'de hash'li oturum jetonu, tek kullanımlık süreli jetonlar, hız sınırı). *Onaylandı.* Parçalar: argon2 parola özeti, DB'de yalnızca hash'i tutulan rastgele oturum jetonu, tek kullanımlık süreli sıfırlama/aktivasyon jetonları, giriş hız sınırı.
- **Öğrenci doğrulama:** OBS yok; BAÜN e-posta doğrulaması + transkript incelemesi. *Onaylandı.*
- **Barındırma:** VPS yoksa Vercel + Neon (Postgres) + Vercel Blob/R2 (dosya) + Resend (e-posta) + Vercel Cron. Sunucu diskine yazmayız; HTML5 oyunları ikinci bir origin'den sunulur. VPS alınırsa docker-compose ile taşınabilir kalır.
- **Tasarım:** "Dino Run" (bkz. `DESIGN.md`).

---

## Faz 0 — Temel (1. hafta) ✅ kısmen
- [x] Repo iskeleti, TypeScript, lint, test altyapısı, docker-compose, `.env.example`, `.gitignore`
- [x] Tasarım dili ("Dino Run") ve animasyonlu landing prototipi
- [x] Yerel Postgres + `lib/db.ts` bağlantısı doğrulandı (ilk migrasyon Faz 1 şemasıyla gelir)
- [x] Merkezi hata yönetimi (`lib/errors.ts`), `env` doğrulaması (`lib/env.ts`); [ ] loglama (PII yok) Faz 1'de
- [x] CI (typecheck + lint + test + build) — `.github/workflows/ci.yml`
- [x] Klasör düzeni: `src/modules/<alan>/{schema,repo,service,actions}` — bkz. `ARCHITECTURE.md`
- [x] Proje skill'leri (`.claude/skills/`) ve `CLAUDE.md`

## Faz 1 — Kimlik, roller, yetki (PDF 01, 22, 23 · ~9 puan) ✅ (CSP hariç)
- [x] Şema: `users`, `roles`, `event_memberships(user, event, role)` — **aynı kişide çok rol, etkinlik bazlı yetki**
- [x] Giriş/çıkış, parola özeti (argon2/scrypt), oturum iptali, giriş hız sınırı
- [x] Tek kullanımlık geçici şifre / aktivasyon bağlantısı (süreli, tek kullanımlık, ilk girişte zorunlu değişim)
- [x] Sunucu tarafı `can(user, action, resource)` yetkilendirme (IDOR/BOLA kontrolü her endpoint'te)
- [x] CSRF, güvenlik başlıkları, denetim kaydı (`audit_log`); [ ] nonce'lu CSP → Faz 9
- [x] Profil düzenleme, hesap etkinleştirme/pasifleştirme, şifre sıfırlama
- [x] **Testler:** kabul 05, 07 (geçici şifre tekrar kullanılamaz, yetkisiz etkinliğe erişim engellenir)

## Faz 2 — Etkinlik, tema, yapılandırma (PDF 02, 20 · ~6 puan) ✅ (dilim 1–2)
- [x] `events` (taslak/yayın/arşiv, yıl, kurallar, tarihler), kontenjanlar (programcı/tasarımcı); [x] aşamalar+görünürlük
- [x] Etkinlik başına tema tokenları (logo, kapak, renk, font, ana sayfa düzeni) → CSS değişkenleri
- [x] Yönetim paneli (katalog: kontenjan, eşik, devam oranı; ücret/kriter ilgili fazda): tüm "sabit olmaması gereken" ayarlar (kontenjan, eşik, ücret, kriter…) tek `settings` mekanizması
- [x] Geri sayım, taslak ön izleme; [x] sponsor, eğitmen, organizatör, SSS; tema geçmişi
- [x] Landing'deki sahte veriyi (`landing-data.ts`) DB'ye bağla

## Faz 3 — Başvuru ve seçim (PDF 03, 04, 05 · ~10 puan, en riskli faz) ✅
- [x] Dinamik başvuru formu (zorunlu/isteğe bağlı alanlar yönetimden), fakülte/bölüm kataloğu, Zod ortak doğrulama
- [x] Yalnız BAÜN öğrencisi: e-posta alan adı + **e-posta doğrulama**; OBS yok → "öğrenci durumu" için belgeyle/transkriptle doğrulama akışı
- [x] Dosya altyapısı (`files`: depolama arayüzü, magic-byte denetimi, kota, yetkili indirme, denetim) + transkript yükleme ucu + yetim dosya temizliği
- [x] Mükerrer başvuru: **DB UNIQUE(event, user)** + hızlı çift tıklama testi
- [x] Süre içinde güncelleme, sonuç takibi, başvuru e-postası
- [x] Değerlendirme: filtre, bağımsız organizatör puanları, özel notlar, dinamik kriter/ağırlık, 2.–3. sınıf önceliği, önceki ret önceliği, asil/yedek liste, manuel gerekçeli seçim, güvenli CSV dışa aktarma, GitHub API (kesintiye dayanıklı)
- [x] Kabul: onay/ret + otomatik katılımcı rolü, son tarih, süresi dolan davet → yedek adaya geçiş, **eş zamanlı kabulde kontenjan aşılmaz** (transaction + `pg_advisory_xact_lock`), e-posta kuyruğu + yeniden deneme
- [x] **Testler:** kabul 01–04, 06, 19, 21 ✅

## Faz 4 — Eğitim kampı, yoklama, ücret (PDF 06, 07, 08, 09 · ~10 puan) ✅
- [x] Eğitim takvimi, çoklu eğitmen/yardımcı, materyal paylaşımı, soru-cevap, değerlendirme
- [x] Yoklama: manuel + süreli QR (imzalı, kısa ömürlü), mükerrer engeli, geç/mazeretli, devam oranı, uyarılar
- [x] Ücret: kişi/eğitim bazlı tarife, planlanan–gerçekleşen süre, organizatör onayı, otomatik hakediş, ödeme durumları, **onaylı hakedişlerin korunması + düzeltme kaydı**, eğitmen yalnız kendi hakedişini görür
- [x] Yaratıcı girdiler (2 kavram + 2 renk + 1 cümle), son tarihe kadar düzenleme, takım kurulana dek gizlilik
- [x] **Testler:** kabul 08–09, 16–18 ✅

## Faz 5 — Takımlar ve Game Jam (PDF 10, 11, 12 · ~8 puan) ✅
- [x] Takım oluşturma algoritması (yapılandırılabilir sayı/dağılım, dengeli + rastgele tohumlu, ön izleme, yeniden oluşturma, manuel değişiklik, geçmiş)
- [x] Yarışma teması zamanlı açılır (erken erişim sunucuda engellenir), geri sayım, süre uzatma
- [x] Takım görevleri, devlog, GitHub bağlantısı, destek talepleri
- [x] Oyun kaydı + sürümlü teslim, son tarih sonrası değişiklik engeli, jüriye giden sürüm kesinleştirme
- [x] Yayın: organizatör onayı, kalıcı oyun sayfası, **HTML5 oyunları ayrı origin + sandbox iframe** (ana sunucuda çalıştırılmaz)
- [x] **Testler:** kabul 10–13, 23 ✅

## Faz 6 — Jüri ve oylama (PDF 13 · ~3 puan) ✅
- [x] Jüri atama (çıkar çatışması engeli), kriter/ağırlık/aralık, taslak→onay, yazılı geri bildirim
- [x] Onaylı puan kilidi (başkası değiştiremez + DB tetikleyici), tie-break kuralları, çoklu ödül, planlı sonuç açıklama
- [x] Halk favorisi: mükerrer/kötüye kullanım engeli, **eş zamanlı oylarda tutarlılık** (sayaçsız `UNIQUE + COUNT`)
- [x] **Testler:** kabul 14–15, 24 ✅

## Faz 7 — Sosyal alan, bildirim, sertifika, bütçe (PDF 14–17 · ~5 puan)
- [ ] Duyurular (rol/etkinlik bazlı, planlı), uygulama içi + e-posta bildirim, şablonlar, hatırlatmalar
- [ ] Medya: yükleme, albüm, beğeni/yorum/etiket, bildirme + moderasyon, canlı duvar
- [ ] Sertifika: şablon, PDF üretimi, koşula göre otomatik, **benzersiz no + QR doğrulama**, iptal
- [ ] Sponsor/bütçe/envanter/görev dağılımı/maliyet raporu

## Faz 8 — Arşiv, yönetim paneli, raporlar (PDF 18, 19 · ~3 puan)
- [ ] Kalıcı arşiv sayfaları (etkinliğin kendi teması korunur), arama/filtre, gizli veri yayınlanmaz
- [ ] Dashboard: grafikler, tablolar, filtreler, Excel/CSV, PDF çıktı, yıllar arası karşılaştırma

## Faz 9 — Sertleştirme, test, canlıya alma (PDF 25, 26, 27 · ~20 puan dolaylı)
- [ ] 24 kabul senaryosunun tamamı otomatik testte (izlenebilirlik tablosu `docs/TESTS.md`)
- [ ] Erişilebilirlik (klavye, kontrast, form hataları), mobil yoklama deneyimi, sayfalama, indeks/sorgu optimizasyonu, ölçümlü performans testi
- [ ] Tehdit analizi (STRIDE) + OWASP ASVS kontrol listesi — `docs/SECURITY.md`
- [ ] Yedekleme/geri yükleme betiği, örnek veri (**sentetik**), migrasyon
- [ ] HTTPS ile canlı yayın, üretim DB, demo rol hesapları, **3 örnek etkinlik** (başvuru açık / eğitim-yarışma / tamamlanmış-arşiv)
- [ ] README, ER diyagramı, yetki matrisi, API dokümanı, sürüm notları, bilinen sınırlılıklar

## Savunma hazırlığı (10 puan) — süreç boyunca
- Her faz sonunda 5 dk'lık "mimari / veri modeli / güvenlik" anlatımı notu (`docs/DEFENSE.md`)
- Canlı kod değişikliği provası: yeni bir kural/alan ekleme (ör. yeni başvuru alanı, yeni kontenjan kuralı)
- Yapay zekâ kullanımı serbest ama **her satırı açıklayabilmeliyiz**; üretilen kodu okuyup anlamadan birleştirmiyoruz

## Önerilen sıra ve gerekçe
Faz 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9. Güvenlik (20) ve fonksiyonel (30) puanı en ağır; **Faz 1 ve 3 kalitesi** notun belkemiği. Zaman daralırsa Faz 7 (medya) ve Faz 8 (PDF çıktı) kısılır, Faz 1–6 ve test asla kısılmaz.
