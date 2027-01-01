# Güvenlik Analizi ve Kontrol Listesi (PDF 22, 23, 24)

## 1. STRIDE Tehdit Modeli ve Karşı Önlemler

| Varlık / Akış | Tehdit (STRIDE) | Uygulanan Kontrol | Doğrulayan Test |
|---|---|---|---|
| Kimlik ve Oturum | Spoofing / Elevation | Argon2id parola özeti, DB'de yalnızca hash'li oturum jetonu, `__Host-session` (`HttpOnly`, `Secure`, `SameSite=Lax`; yalnızca `APP_URL` http ile yerel adresse `session` ve `Secure` yok, çünkü Safari orada saklamaz: `cookie.test.ts`), tek kullanımlık süreli jetonlar, giriş hız sınırı (`rate_limits`). | `tests/integration/identity.test.ts` (kabul 05, 07), `tests/e2e/auth.spec.ts` |
| Başvuru & Transkript | Tampering / Info Disclosure / DoS | DB `UNIQUE(event, user)` + kısmi `UNIQUE(event, student_no)`, magic-byte & PDF etkin içerik taraması, UUID anahtarlı depolama, kullanıcı kotası (`pg_advisory_xact_lock`), `/api/files/[id]` yetki kontrolü + `attachment` + `nosniff` + `sandbox` CSP + SHA-256 bütünlük. | `tests/integration/applications.test.ts` (kabul 01), `tests/integration/files.test.ts` (kabul 06, 19), `src/modules/files/inspect.test.ts` |
| Seçim & Kabul | Tampering / Elevation | Bağımsız değerlendirme gizliliği, manuel kararda gerekçe DB `CHECK`, kategori bazlı `pg_advisory_xact_lock` + DB kapasite tetikleyicisi (`0010_plan_guards.sql`), aynı transaction outbox e-postası, CSV formül enjeksiyonu koruması (`lib/csv.ts`). | `tests/integration/selection.test.ts` (kabul 03, 21), `tests/integration/admissions.test.ts` (kabul 02, 04) |
| Yoklama & Hakediş | Repudiation / Tampering / Info Disclosure | HMAC-SHA256 imzalı kısa ömürlü QR (`timingSafeEqual`), DB `UNIQUE(session, user)`, onaylı hakediş DB immutability tetikleyicisi + `payroll_adjustments` append-only tetikleyicisi, SQL'de `user_id` sahiplik filtresi. | `tests/integration/camp.test.ts` (kabul 08, 09, 16, 17, 18) |
| Takım, Jam & HTML5 Oyun | Info Disclosure / Tampering / XSS | Canlı DB aktif üyelik kontrolü (önbelleksiz), `reveal_at` tema kapısı + `jam.theme.peek` denetimi, teslim süre kilidi, zip bombası (`maxOutputLength`) + yol geçişi + uzantı beyaz listesi, `src/proxy.ts` ayrı `GAME_ORIGIN` host izolasyonu + `sandbox allow-scripts` (`allow-same-origin` YOK). | `tests/integration/faz5-jam.test.ts` (kabul 10–13, 23), `src/modules/submissions/html5-zip.test.ts` |
| Jüri & Halk Oylaması | Tampering / Spoofing | Ağırlık toplamı=100 + kilit DB tetikleyicisi, onaylı puan DB kilidi, çıkar çatışması kontrolü, sayaçsız `UNIQUE(event, user) + COUNT(*)` oy tutarlılığı, oy gizliliği (`audit_log`'da `gameId` yok). | `tests/integration/judging.test.ts` (kabul 14, 15, 24) |
| Sertifika & Arşiv | Spoofing / Info Disclosure / Tampering | 128-bit tahmin edilemez `verify_code`, anlık iptal + PDF "GEÇERSİZ / İPTAL EDİLDİ" damgası, arşivde sabitlenmiş tema sürümü, kişisel verisiz açık sütun listeleri ve `assertNotArchived` yazma kilidi. | `tests/integration/faz7-8.test.ts` (kabul 20, 22), `tests/integration/authz-matrix.test.ts` |
| Denetim, Log & CSP | Repudiation / XSS / Info Disclosure | `audit_log` üzerinde `BEFORE UPDATE OR DELETE` append-only DB tetikleyicisi (`0001_audit_append_only.sql`); `src/lib/log.ts` PII beyaz listeli logger + ESLint `no-console`; `src/proxy.ts` istek başı taze kriptografik nonce'lu CSP (`strict-dynamic`, `frame-ancestors 'none'`). | `tests/integration/identity.test.ts`, `src/lib/log.test.ts`, `src/proxy.test.ts`, `tests/e2e/hardening-a11y.spec.ts` |
| Görsel yükleme | Tampering / DoS / Info Disclosure | Yalnız içerik denetiminden geçen PNG/JPEG, akışta boyut sınırı, kota ve hız sınırı; galeri görseli görme yetkisi olmayana 404; `sandbox` CSP + `nosniff`. | `tests/integration/event-extras.test.ts` |
| Bakım & Veri Saklama | Data Retention / DoS | `/api/cron/cleanup` süresi dolmuş oturum/jeton/hız sınırı sayaçlarını ve `application.retention_days` sonrası transkript dosyalarını depodan siler. | `tests/integration/authz-matrix.test.ts` |

## 2. OWASP ASVS Kontrol Özeti
- **V2 (Kimlik Doğrulama):** ✔ Argon2id, tek kullanımlık hash'li jetonlar, giriş hız sınırı, hesap var/yok aynı yanıt.
- **V3 (Oturum Yönetimi):** ✔ DB tabanlı iptal edilebilir oturumlar, `__Host-` çerez, çıkışta güvenli silme.
- **V4 (Erişim Kontrolü):** ✔ Saf `can()` varsayılan RED, her sunucu ucu/sayfada çağrılır, IDOR → 404, 34 eylem × 6 rol tablo testi (`authz-matrix.test.ts`).
- **V5 (Girdi Doğrulama):** ✔ Zod `.strict()` + PostgreSQL `CHECK`/`UNIQUE`/`FK` kısıtları + React kaçışlama + CSV formül nötralizasyonu.
- **V7 (Hata ve Günlük):** ✔ `AppError` / `toPublicError` iç hata sızdırmaz; `audit_log` append-only; `src/lib/log.ts` PII'siz yapılandırılmış logger + ESLint `no-console`.
- **V8 (Veri Koruma):** ✔ Transkript saklama süresi (`application.retention_days`, varsayılan 90 gün) cron ile depodan silme; arşivde kişisel veri sızıntı engeli.
- **V12 (Dosya ve Kaynaklar):** ✔ Magic-byte, PDF aktif içerik reddi, ZIP bombası/yol geçişi koruması, UUID depolama anahtarları, ayrı `GAME_ORIGIN`.
- **V13–V14 (API ve Yapılandırma):** ✔ Route handler'larda `assertSameOrigin` CSRF kontrolü, istek başına taze nonce'lu CSP (`src/proxy.ts`), cron uçlarında fail-closed `timingSafeEqual`, tüm ayarlar veritabanında, sırlar `.env`'de.

## 3. Hız sınırları
| İşlem | Sınır |
|---|---|
| Giriş | 15 dakikada IP başına 30, e-posta başına 8 |
| Kayıt / parola sıfırlama | saatte IP başına 10, e-posta başına 3 |
| Tüm yazma işlemleri | kullanıcı başına dakikada 120 |
| Görsel yükleme | kullanıcı başına saatte 60 |

### Parolasız örnek giriş (`/gez`)
Yalnızca `DEMO_LOGIN=1` iken vardır, kapalıyken sayfa ve işlem 404 döner. Girilebilen hesaplar koddaki sabit listedir (`identity/demo.ts`), hepsi `@demo.example`. `ALLOWED_EMAIL_DOMAIN` içinde `demo.example` yoksa uygulama başlamaz; böylece gerçek kurulumda açık kalamaz. Yetki denetimi aynıdır: örnek jüri yalnızca jürinin gördüğünü görür.

## 4. Bilinen sınırlılıklar
- PDF taraması ham nesne adlarına bakar (sıkıştırılmış akışlardaki betikler görülmez; indirme `attachment + nosniff + sandbox CSP` ile hafifletilir). Antivirüs taraması yok.
- Görsellerdeki EXIF bilgisi tarayıcıda yeniden kodlamayla silinir; API'ye doğrudan gönderilen dosyada sunucu silmez.
- Forma eklenmeden bırakılan görsel yüklemeleri otomatik silinmez (transkript yetimleri silinir).
- Bulut Blob/R2 depolama uygulaması yok; canlı HTTPS dağıtımı yapılmadı.
