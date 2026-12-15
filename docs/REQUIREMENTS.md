# Gereksinim izlenebilirliği

Kaynak: `Game_Jam_Donem_Projesi.pdf`. Durum: ⬜ başlanmadı · 🟡 kısmi · ✅ bitti (`gamejam-spec` "bitti tanımı" geçildi).
Bir madde ancak gerçekten çalışıyor, güvenli ve testliyse ✅ olur; yalnızca arayüz hazırsa 🟡.

| # | Gereksinim | Modül | Faz | Durum |
|---|---|---|---|---|
| 01 | Kullanıcı ve yetki yönetimi | identity | 1 | 🟡 hesap açma/pasifleştirme, çoklu rol, etkinlik bazlı yetki tamam; roller etkinlik ekranlarına bağlandıkça ✅ |
| 02 | Etkinlik ve görsel tema | events | 2 | ✅ etkinlik, durum, tarihler, aşamalar+görünürlük, kontenjan, tema (logo/kapak/arka plan/renk/font/düzen), tema geçmişi, sponsor/eğitmen/organizatör/SSS, geri sayım, taslak ön izleme |
| 03 | Başvuru formu ve doğrulama | applications, files | 3 | ✅ BAÜN e-posta doğrulamalı kayıt, dinamik zorunlu alanlar, fakülte/bölüm yönetimi, transkript ≤10 MB, mükerrer engeli (DB UNIQUE), süre içi güncelleme, yetim dosya temizliği |
| 04 | Aday değerlendirme ve seçim | selection | 3 | ✅ filtreleme, transkript inceleme, bağımsız organizatör puanları + özel notlar, dinamik kriter/ağırlık, 2.–3. sınıf ve önceki ret önceliği, GitHub API (kesintide çalışır), asil/yedek, gerekçeli manuel seçim, güvenli CSV |
| 05 | Kabul ve katılım onayı | admissions, notifications (outbox) | 3 | ✅ eş zamanlı kontenjan kilidi (`pg_advisory_xact_lock`), outbox e-posta + yeniden deneme, onay/ret, otomatik `participant` rolü, süre dolumu + yedekten çağırma |
| 06 | Eğitim kampı yönetimi | training | 4 | ✅ oturum takvimi, çoklu eğitmen/yardımcı, materyal paylaşımı, soru-cevap, değerlendirme |
| 07 | Eğitmen ve yardımcı eğitmen ücretleri | payroll | 4 | ✅ tarife, plan/gerçekleşen süre, onay + kilit, denetimli düzeltme kaydı, ödeme, maliyet raporu, kişisel erişim sınırı |
| 08 | Yoklama ve devam zorunluluğu | attendance | 4 | ✅ manuel + imzalı süreli QR, mükerrer engeli (DB UNIQUE), geç/mazeretli, devam oranı + uyarı, değişiklik geçmişi |
| 09 | Yaratıcı girdiler | creative | 4 | ✅ yapılandırılabilir kavram/renk sayısı + cümle, son tarihe kadar düzenleme, takım kurulana dek gizlilik, eksik takibi |
| 10 | Takım oluşturma | teams | 5 | ✅ dengeli + tohumlu algoritma (500 özellik testi), ön izleme, gerekçeli taşıma/çıkarma, geçmiş, ayrılan üye anlık yetki düşümü |
| 11 | Game Jam süreci | jam | 5 | ✅ zamanlı tema açılışı (erken okuma engeli), teslim son tarihi + süre uzatma, görev panosu, devlog, GitHub deposu, destek talepleri |
| 12 | Oyun teslim ve yayınlama | submissions, files | 5 | ✅ sürümlü HTML5 zip teslimi (zip bombası/yol geçişi korumalı), süre kilidi, sürüm kesinleştirme, yayın onayı, `/oyun/[slug]` + ayrı `GAME_ORIGIN` sandbox iframe |
| 13 | Jüri değerlendirmesi | judging | 6 | ✅ ağırlık toplamı=100 + kilit, çıkar çatışması engeli, onaylı puan DB kilidi, eşitlik bozma, çoklu ödül, planlı açıklama, eş zamanlı halk oylaması |
| 14 | Duyuru ve bildirim | notifications | 7 | ✅ rol/etkinlik bazlı planlı duyuru, uygulama içi + outbox e-posta, yinelenen dağıtım engeli |
| 15 | Medya ve sosyal paylaşım | media | 7 | ✅ albüm (üye/herkese açık), beğeni, yorum, bildirme + moderasyon, herkese açık canlı duvar |
| 16 | Sertifika ve belgeler | certificates | 7 | ✅ devam/teslim koşulu, PDF 1.4 üretimi, 128-bit QR doğrulama (`/sertifika/[kod]`), anlık iptal (kabul 22) |
| 17 | Sponsor, kaynak ve bütçe | budget | 7 | ✅ kuruş bazlı sponsor, bütçe kalemi, void gider, envanter, `payroll` entegreli maliyet raporu |
| 18 | Etkinlik arşivi | archive | 8 | ✅ sabitlenmiş tema sürümü (kabul 20), `/arsiv` + `/arsiv/[slug]`, kişisel verisiz açık sütun listeleri |
| 19 | Yönetim paneli ve istatistikler | reports | 8 | ✅ etkinlik hunisi, SVG grafik + tablo, yıllar arası karşılaştırma, güvenli CSV |
| 20 | Yapılandırma ilkesi | events (settings), çapraz | 2+ | 🟡 ayar kataloğu + yönetim ekranı + landing DB'den; ücret/kriter/ağırlık ayarları ilgili fazlarda eklenir |
| 21 | Yazılım mimarisi ve veritabanı | tüm modüller, lib | 0+ | 🟡 iskelet |
| 22 | Kimlik doğrulama ve yetkilendirme | identity | 1 | 🟡 giriş, oturum, tek kullanımlık jeton, hız sınırı, `can()` tamam; yeni modüllerde `can()` genişler |
| 23 | Web ve API güvenliği | identity, audit, lib, çapraz | 1+, 9 | 🟡 başlıklar, CSRF (Origin+SameSite), denetim kaydı, IDOR→404 tamam; nonce'lu CSP, tehdit analizi Faz 9 |
| 24 | Dosya ve kişisel veri güvenliği | files, submissions | 3, 5, 9 | ✅ magic-byte/zip koruması, yetkili indirme, saklama politikası (`purgeExpiredTranscripts`); açık: PDF için harici tarama (KRITIK-NOTLAR) |
| 25 | UI/UX, performans ve test | components, tests, çapraz | 0–9 | ✅ v2 arayüz (Yağmur) tüm sitede, erişilebilirlik/mobil e2e, performans testleri (`docs/PERF.md`) |
| 26 | Kritik kabul testleri | tests/ | 1–9 | ✅ 24/24 (`docs/TESTS.md`, `scripts/check-acceptance.ts`) |
| 27 | Git, dokümantasyon ve canlıya alma | docs, çapraz | 0, 9 | 🟡 repo+README |

## Puanlama (100)
Fonksiyonel 30 · Mimari ve veritabanı 15 · Sistem güvenliği 20 · UI/UX 10 · Test ve performans 10 · Git/dokümantasyon/canlı 5 · Bireysel savunma ve canlı kod değişikliği 10.
Teslim: canlı URL, GitHub URL, teknik belgeler, test ve güvenlik raporları. En az üç örnek etkinlik (başvuru açık / eğitim-yarışma / tamamlanmış-arşivlenmiş).

## Varsayımlar ve kararlar
- OBS entegrasyonu yok: öğrenci durumu = BAÜN e-posta doğrulaması + transkript incelemesi.
- Kimlik doğrulama: kendi ince oturum katmanımız (argon2, hash'li oturum jetonu, tek kullanımlık jetonlar, hız sınırı) — onaylandı.
- Tüm yapılandırılabilir değerler yönetim panelinden (PDF 20).
