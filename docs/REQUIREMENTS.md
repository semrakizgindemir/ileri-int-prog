# Gereksinim izlenebilirliği

Kaynak: `Game_Jam_Donem_Projesi.pdf`. Durum: ⬜ başlanmadı · 🟡 kısmi · ✅ bitti (`gamejam-spec` "bitti tanımı" geçildi).
Bir madde ancak gerçekten çalışıyor, güvenli ve testliyse ✅ olur; yalnızca arayüz hazırsa 🟡.

| # | Gereksinim | Modül | Faz | Durum |
|---|---|---|---|---|
| 01 | Kullanıcı ve yetki yönetimi | identity | 1 | ✅ hesap açma/pasifleştirme, çoklu rol, etkinlik bazlı yetki, başvurana `applicant` rolü, yetki matrisi (`PERMISSIONS.md`) |
| 02 | Etkinlik ve görsel tema | events | 2 | ✅ etkinlik, durum, tarihler, aşamalar+görünürlük, kontenjan, tema (logo/kapak/arka plan/renk/font/düzen), tema geçmişi, sponsor/eğitmen/organizatör/SSS, geri sayım, taslak ön izleme, konum/iletişim, önceki etkinlikten kopyalama |
| 03 | Başvuru formu ve doğrulama | applications, files | 3 | ✅ BAÜN e-posta doğrulamalı kayıt, dinamik zorunlu alanlar, fakülte/bölüm yönetimi, transkript ≤10 MB, mükerrer engeli (DB UNIQUE), süre içi güncelleme, yetim dosya temizliği, organizatörün eklediği özel sorular |
| 04 | Aday değerlendirme ve seçim | selection | 3 | ✅ filtreleme, transkript inceleme, bağımsız organizatör puanları + özel notlar, dinamik kriter/ağırlık, 2.–3. sınıf ve önceki ret önceliği, GitHub API (kesintide çalışır), asil/yedek, gerekçeli manuel seçim, güvenli CSV |
| 05 | Kabul ve katılım onayı | admissions, notifications (outbox) | 3 | ✅ eş zamanlı kontenjan kilidi (`pg_advisory_xact_lock`), outbox e-posta + yeniden deneme, onay/ret, otomatik `participant` rolü, süre dolumu + yedekten çağırma |
| 06 | Eğitim kampı yönetimi | training | 4 | ✅ oturum takvimi, çoklu eğitmen/yardımcı, materyal paylaşımı, soru-cevap, değerlendirme, takvim görünümü, değişiklik/iptal bildirimi |
| 07 | Eğitmen ve yardımcı eğitmen ücretleri | payroll | 4 | ✅ tarife, plan/gerçekleşen süre, onay + kilit, denetimli düzeltme kaydı, ödeme, maliyet raporu, kişisel erişim sınırı |
| 08 | Yoklama ve devam zorunluluğu | attendance | 4 | ✅ manuel + imzalı süreli QR, mükerrer engeli (DB UNIQUE), geç/mazeretli, devam oranı + uyarı, değişiklik geçmişi |
| 09 | Yaratıcı girdiler | creative | 4 | ✅ yapılandırılabilir kavram/renk sayısı + cümle, son tarihe kadar düzenleme, takım kurulana dek gizlilik, eksik takibi, türler ve adetler ayardan |
| 10 | Takım oluşturma | teams | 5 | ✅ dengeli + tohumlu algoritma (500 özellik testi), ön izleme, gerekçeli taşıma/çıkarma, geçmiş, ayrılan üye anlık yetki düşümü, takım logosu ve profili |
| 11 | Game Jam süreci | jam | 5 | ✅ zamanlı tema açılışı (erken okuma engeli), teslim son tarihi + süre uzatma, görev panosu, devlog, GitHub deposu, destek talepleri |
| 12 | Oyun teslim ve yayınlama | submissions, files | 5 | ✅ sürümlü HTML5 zip teslimi (zip bombası/yol geçişi korumalı), süre kilidi, sürüm kesinleştirme, yayın onayı, `/oyun/[slug]` + ayrı `GAME_ORIGIN` sandbox iframe, teknolojiler, oynanış, görev dağılımı, kapak/ekran görüntüsü/video/indirme bağlantısı |
| 13 | Jüri değerlendirmesi | judging | 6 | ✅ ağırlık toplamı=100 + kilit, çıkar çatışması engeli, onaylı puan DB kilidi, eşitlik bozma, çoklu ödül, planlı açıklama, eş zamanlı halk oylaması |
| 14 | Duyuru ve bildirim | notifications | 7 | ✅ rol/etkinlik bazlı planlı duyuru, uygulama içi + outbox e-posta, yinelenen dağıtım engeli, otomatik zamanlayıcı, hatırlatmalar, e-posta şablonu yönetimi |
| 15 | Medya ve sosyal paylaşım | media | 7 | ✅ albüm (üye/herkese açık), beğeni, yorum, bildirme + moderasyon, herkese açık canlı duvar, görsel yükleme, video bağlantısı, kişi/takım etiketi, albüm/etiket/gün filtresi |
| 16 | Sertifika ve belgeler | certificates | 7 | ✅ devam/teslim koşulu, PDF 1.4 üretimi, 128-bit QR doğrulama (`/sertifika/[kod]`), anlık iptal (kabul 22), etkinliğe özel belge şablonu, yardımcı eğitmen belgesi |
| 17 | Sponsor, kaynak ve bütçe | budget | 7 | ✅ kuruş bazlı sponsor, bütçe kalemi, void gider, envanter, `payroll` entegreli maliyet raporu, organizatör görev dağılımı, takıma ekipman teslimi, ikram planı |
| 18 | Etkinlik arşivi | archive | 8 | ✅ sabitlenmiş tema sürümü (kabul 20), `/arsiv` + `/arsiv/[slug]`, kişisel verisiz açık sütun listeleri |
| 19 | Yönetim paneli ve istatistikler | reports | 8 | ✅ etkinlik hunisi, SVG grafik + tablo, yıllar arası karşılaştırma, güvenli CSV, PDF rapor |
| 20 | Yapılandırma ilkesi | events (settings), çapraz | 2+ | ✅ ayarlar, başvuru soruları, yaratıcı girdi türleri, ücret, kriter, ağırlık ve belge/e-posta şablonları yönetim ekranından |
| 21 | Yazılım mimarisi ve veritabanı | tüm modüller, lib | 0+ | ✅ modül/katman ayrımı, teknoloji gerekçeleri ve ER (`ARCHITECTURE.md`, `ER.md`), migrasyon, seed, denenmiş yedek/geri yükleme |
| 22 | Kimlik doğrulama ve yetkilendirme | identity | 1 | ✅ argon2id, iptal edilebilir oturum, tek kullanımlık jeton, giriş hız sınırı, her istekte `can()` + sahiplik |
| 23 | Web ve API güvenliği | identity, audit, lib, çapraz | 1+, 9 | ✅ nonce'lu CSP, güvenlik başlıkları, CSRF, IDOR→404, yazma hız sınırı, denetim kaydı, tehdit analizi (`SECURITY.md`); HTTPS canlı dağıtımla gelir (27) |
| 24 | Dosya ve kişisel veri güvenliği | files, submissions | 3, 5, 9 | ✅ magic-byte/zip koruması, yetkili indirme, ayrı oyun origin'i, saklama politikası; sınır: antivirüs taraması yok (`SECURITY.md` §4) |
| 25 | UI/UX, performans ve test | components, tests, çapraz | 0–9 | ✅ v2 arayüz (Yağmur) tüm sitede, erişilebilirlik/mobil e2e, performans testleri (`docs/PERF.md`), açık/koyu görünüm, sayfalama, yükleme ilerlemesi |
| 26 | Kritik kabul testleri | tests/ | 1–9 | ✅ 24/24 (`docs/TESTS.md`, `scripts/check-acceptance.ts`) |
| 27 | Git, dokümantasyon ve canlıya alma | docs, çapraz | 0, 9 | 🟡 git, README, kurulum/deploy, ER, yetki matrisi, API, tehdit analizi, test raporu, yedekleme, sürüm notu hazır; **eksik: HTTPS ile erişilen canlı uygulama** (karar: şimdilik yerelde) |

## Puanlama (100)
Fonksiyonel 30 · Mimari ve veritabanı 15 · Sistem güvenliği 20 · UI/UX 10 · Test ve performans 10 · Git/dokümantasyon/canlı 5 · Bireysel savunma ve canlı kod değişikliği 10.
Teslim: canlı URL, GitHub URL, teknik belgeler, test ve güvenlik raporları. En az üç örnek etkinlik (başvuru açık / eğitim-yarışma / tamamlanmış-arşivlenmiş).

## Varsayımlar ve kararlar
- OBS entegrasyonu yok: öğrenci durumu = BAÜN e-posta doğrulaması + transkript incelemesi.
- Kimlik doğrulama: kendi ince oturum katmanımız (argon2, hash'li oturum jetonu, tek kullanımlık jetonlar, hız sınırı) — onaylandı.
- Tüm yapılandırılabilir değerler yönetim panelinden (PDF 20).
