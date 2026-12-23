# Mimari ve klasör yapısı

```
.claude/skills/        Proje skill'leri (Claude Code için çalışma kuralları)
CLAUDE.md              Projeye giriş: komutlar, kurallar, skill listesi
db/
  migrations/          Drizzle SQL migrasyonları (commit'lenir, elle düzenlenmez)
  seed/                SADECE sentetik örnek veri (3 örnek etkinlik, demo rol hesapları)
docs/                  gereksinim, mimari, ER, yetki matrisi, API, güvenlik, dağıtım, test raporu, savunma
scripts/               Yedekleme/geri yükleme, bakım betikleri
tests/
  integration/         Gerçek Postgres'e karşı servis/repo testleri
  e2e/                 Playwright uçtan uca
  perf/                Ölçümlü performans testleri
  fixtures/            Sentetik test verisi
src/
  app/                 Next.js rotaları (yalnızca yönlendirme + sayfa bileşimi)
    (public)/          Vitrin: ana sayfa, etkinlik sayfaları, arşiv, oyun sayfaları
    (auth)/            Giriş, şifre sıfırlama, ilk giriş şifre değişimi        [Faz 1]
    (panel)/           Rol bazlı paneller. `panel/(home)` genel sayfalar + sistem yönetimi, `panel/etkinlik/[slug]` etkinlik çalışma alanı; ikisinin menüsü kendi `layout.tsx`'inde. Yetki layout'ta değil, her sayfada denetlenir.
    api/               Harici/uzun işlem uçları (cron, webhook, dosya indirme)
  components/
    dino/              Piksel dinozor, kaktüs, sprite yardımcıları
    landing/           Vitrin bölümleri
    ui/                Tüm sayfalarda ortak bileşenler (buton, form alanı, tablo…)
  lib/                 Altyapı: db, env, errors, clock, csv, pdf, sayfalama, yükleme (iş kuralı YOK)
  jobs.ts              Zamana bağlı işler: modül servislerini bir araya getirir
  scheduler.ts         Kendi sunucusunda dakikalık zamanlayıcı (`instrumentation.ts` başlatır)
  modules/             İş alanları (aşağıda), her biri kendi katmanlarıyla
```

Rotalar yalnızca ihtiyaç olduğunda oluşturulur (boş klasör bırakılmaz); `(auth)` ve `(panel)` ilgili fazda eklenir.

## Katman kuralı
`app/ → modules/*/actions → service → repo → db`

- `components/` `repo`/`db` import etmez.
- Modüle özgü bileşenler `src/modules/<alan>/ui/` içinde; birden çok modülün kullandığı genel bileşenler `src/components/ui/`'de.
- Güvenlik başlıkları/CSP nonce gibi istek öncesi işler `src/proxy.ts` (Next 16'da eski middleware) içindedir.
- Modüller birbirinin **service**'ini çağırır; başkasının tablosuna/`repo`'suna dokunmaz.
- `lib/` altyapıdır, iş kuralı içermez. Zamana bağlı kurallar `Clock` ile (test edilebilirlik).
- Hata: servis `AppError` fırlatır, giriş noktası `toPublicError` ile güvenli mesaja çevirir.
- Şema: `src/modules/<alan>/schema.ts` (drizzle-kit bu glob'u okur); migrasyonlar `db/migrations`.

Neden modüler? PDF 21 arayüz/iş mantığı/veri erişimi ayrımı ve yeniden kullanılabilir, yapılandırılabilir sistem istiyor; ayrıca savunmada "şu kuralı değiştir" sorusuna tek dosyada yanıt verebilmek için.

## Modüller
| Modül | Sorumluluk | PDF | Faz |
|---|---|---|---|
| `identity` | Kimlik, roller ve yetki | 01, 22, 23 | 1 |
| `events` | Etkinlik, tema ve yapılandırma | 02, 20, 18 (veri) | 2 |
| `applications` | Başvuru formu ve doğrulama | 03 | 3 |
| `selection` | Aday değerlendirme ve seçim | 04 | 3 |
| `admissions` | Kabul ve katılım onayı | 05 | 3 |
| `training` | Eğitim kampı yönetimi | 06 | 4 |
| `attendance` | Yoklama ve devam zorunluluğu | 08 | 4 |
| `payroll` | Eğitmen ücretleri ve hakediş | 07 | 4 |
| `creative` | Yaratıcı girdiler | 09 | 4 |
| `teams` | Takım oluşturma | 10 | 5 |
| `jam` | Game Jam süreci | 11 | 5 |
| `submissions` | Oyun teslim ve yayınlama | 12, 24 | 5 |
| `judging` | Jüri değerlendirmesi ve oylama | 13 | 6 |
| `notifications` | Duyuru ve bildirim | 14 | 7 |
| `media` | Medya ve sosyal paylaşım | 15 | 7 |
| `certificates` | Sertifika ve belgeler | 16 | 7 |
| `budget` | Sponsor, kaynak ve bütçe | 17 | 7 |
| `archive` | Etkinlik arşivi | 18 | 8 |
| `reports` | Yönetim paneli ve raporlar | 19 | 8 |
| `files` | Dosya depolama ve güvenliği | 24 | 3 |
| `audit` | Denetim kaydı | 23 | 1 |

Her modül klasöründe `README.md` (sorumluluk, kurallar, ilgili kabul testleri) vardır.

## Teknoloji gerekçeleri
| Seçim | Neden | Elenen seçenek |
|---|---|---|
| Next.js (App Router) + React | Sayfa, sunucu eylemi ve API tek projede; sunucu bileşenleri gizli veriyi istemciye taşımaz | ayrı SPA + API: iki dağıtım, iki doğrulama katmanı |
| TypeScript `strict` + `noUncheckedIndexedAccess` | Tip hataları derlemede yakalanır (PDF 21) | JavaScript |
| PostgreSQL | İlişkisel veri; kısıt, tetikleyici, transaction ve danışma kilidi ile yarış koşulları veritabanında çözülür | belge veritabanı: mükerrer/kontenjan kuralı uygulamaya kalır |
| Drizzle | SQL'e yakın, tip güvenli; migrasyonlar okunabilir SQL | ağır ORM: üretilen sorguyu savunmada açıklamak zor |
| Zod | Girdi şeması tek yerde, sunucuda zorunlu | elle doğrulama |
| Kendi oturum katmanı (argon2) | Veritabanı oturumu anında iptal edilebilir | JWT: iptal güç |
| Vitest + Playwright | Gerçek PostgreSQL'e karşı entegrasyon, gerçek tarayıcıda uçtan uca | yalnız sahte nesneli birim testi |

## Ortamlar, uzun işlemler, dış servisler (PDF 21)
- Geliştirme, test (`TEST_DATABASE_URL`, her testte boşaltılır) ve üretim ayrı veritabanı ve `.env` kullanır.
- E-posta istek içinde gönderilmez: aynı transaction'da kuyruğa yazılır, zamanlayıcı gönderir ve hata olursa yeniden dener.
- GitHub kesilirse başvuru ve seçim sürer; hata kaydedilir.

## Dağıtım hedefi
Kalıcı diskli tek sunucu (VPS) + PostgreSQL + ters vekil (HTTPS); ayrıntı `DEPLOY.md`. Vercel için nesne depolama uygulaması gerekir ve henüz yazılmadı. Şimdilik yerelde çalışır.
