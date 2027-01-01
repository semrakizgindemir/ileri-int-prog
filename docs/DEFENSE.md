# Savunma notları

Her özellik bitince şablonla bir bölüm eklenir (`.claude/skills/defense-notes`). Savunmada mimari, veri modeli ve güvenlik anlatılır; canlı kod değişikliği ve yeni gereksinim uygulanır.

## Altyapı ve iskelet — 2026-12-08
**Ne yaptık:** Next.js + TypeScript + Drizzle/PostgreSQL iskeleti, modüler klasör yapısı, Dino Run arayüz prototipi (PDF 21, 25, 27).
**Mimari:** `app → modules/actions → service → repo → db` tek yönlü bağımlılık; altyapı `lib/`'de, iş kuralı modüllerde. Alternatif: tek `services/` klasörü — alan sınırı belirsizleşir, bu yüzden modül başına paket.
**Veri modeli:** Henüz tablo yok; şemalar modül içinde, migrasyonlar SQL olarak commit'lenir.
**Güvenlik:** Güvenlik başlıkları `next.config.ts`'te, ortam değişkeni doğrulaması `lib/env.ts`'te (sırlar repoda yok), iç hata ayrıntısı sızdırmayan `toPublicError` (birim testli).
**Bilinen sınırlılık:** CSP henüz nonce'lu değil (Faz 1); landing verisi sahte örnek (Faz 2'de DB'ye bağlanacak).
**Canlı değişiklik provası:** Yeni palet eklemek = `globals.css`'te bir `[data-palette]` bloğu + `PalettePicker` listesi.

## Faz 1 — Kimlik, roller, yetki — 2026-12-08
**Ne yaptık:** Kendi ince oturum katmanımız; giriş/çıkış, aktivasyon ve parola sıfırlama, hesap/üyelik yönetimi, denetim kaydı, e-posta kuyruğu (PDF 01, 22, 23; kabul 05, 07).
**Mimari:** `can(actor, action, resource)` saf ve varsayılan-reddet; her sayfa/action yetkiyi kendi çağırır (layout'a güvenilmez), servis katmanı yetkiyi tekrar denetler. Auth.js yerine kendi katman: parola girişinde DB oturumu/iptali sunmadığı için.
**Veri modeli:** `users`, `event_memberships` (UNIQUE kullanıcı+etkinlik+rol; çoklu rol/organizatör), `sessions` (yalnızca SHA-256 özeti), `one_time_tokens`, `rate_limits`, `audit_log` (tetikleyiciyle append-only), `email_outbox`. Bkz. `docs/ER.md`.
**Güvenlik:** argon2id; 256-bit oturum jetonu, DB'de yalnızca hash; mutlak 7 gün / boşta 12 saat; jeton tek kullanımlık (atomik `UPDATE … RETURNING`, paralel testli); hesap sızıntısı yok (genel hata + zaman eşitleme); parola değişince oturumlar düşer; yetkisiz erişim 404 (IDOR); hız sınırı DB'de atomik; `__Host-` çerez, HttpOnly, SameSite=Lax; ham jeton DB/audit'te yok.
**Bilinen sınırlılık:** CSP nonce'suz (Faz 9); hız sınırı tablosu temizlenmiyor; yönetici hesap açmayı kendi e-posta sağlayıcısıyla yapar (kendi kendine kayıt Faz 3'te başvuruyla gelir).
**Canlı değişiklik provası:** Yeni rol eklemek = `eventRole` enum + migrasyon, `ROLE_ACTIONS` (authorization.ts) ve `roles.ts` etiketi; test: `authorization.test.ts`.

## Faz 2 / dilim 1 — Etkinlik, tema, yapılandırma — 2026-12-08
**Ne yaptık:** Etkinlik CRUD (taslak/yayın/arşiv), tarihler, kurallar; etkinlik başına tema; ayar kataloğu + yönetim ekranı; ana sayfa ve etkinlik sayfası veritabanından (PDF 02, 20).
**Mimari:** Ayarlar tek `SETTINGS` kataloğunda (anahtar, etiket, Zod şeması, varsayılan); diğer modüller `getSetting(eventId, key)` ile okur, kayıt yoksa varsayılan. Yeni ayar = katalogda bir satır. Etkinlik teması bir CSS `data-palette` alt ağacıdır; başka etkinliği/sayfayı etkilemez (kabul 20). Alternatif: tek `settings` tablosunda serbest anahtar — yazım hatası ve doğrulamasız değer riski; katalog bunu kapatır.
**Veri modeli:** `events` (+CHECK: slug biçimi, yıl aralığı, bitiş≥başlangıç, **yayında/arşivde ise başlangıç ve son başvuru zorunlu**), `event_settings(event_id,key)` PK + jsonb, `event_themes` (palet/font/düzen CHECK, logo/kapak yalnızca https CHECK).
**Güvenlik:** Etkinlik açma yalnızca sistem yöneticisi (`event.create`); düzenleme/ayar/tema `event.manage` + etkinlik kapsamı, yetkisiz = 404; taslak yalnızca yöneticiye görünür, başlıkta bile sızmaz; ayar anahtarı/değeri sunucuda katalogla doğrulanır (bilinmeyen anahtar reddedilir); `javascript:`/`http:` görsel adresi hem Zod'da hem DB CHECK'inde reddedilir; tüm yazmalar denetim kaydına işlenir.
**Bilinen sınırlılık:** Logo/kapak şimdilik harici https adresi (dosya yükleme Faz 3'te `secure-uploads` ile); aşamalar/sponsor/eğitmen/SSS dilim 2.
**Canlı değişiklik provası:** Yeni ayar eklemek = `settings-catalog.ts`'e satır (formda otomatik çıkar). Yeni palet = `globals.css` bloğu + `PALETTES` + migrasyonda CHECK.

## Faz 2 / dilim 2 — Aşamalar, vitrin, tema geçmişi — 2026-12-08
**Ne yaptık:** Dört aşama (başvuru/eğitim/yarışma/sonuç) takvim+görünürlük; sponsor, eğitmen, organizatör, SSS vitrini; arka plan görseli; değişmez tema geçmişi + geri yükleme (PDF 02).
**Mimari:** `events` modülü büyüdüğü için servis ikiye bölündü: `service.ts` (etkinlik/ayar/tema), `content-service.ts` (aşama + vitrin). Ortak giriş: yetki → doğrulama → transaction(yazma + denetim). Ayar ekranı sekmelere ayrıldı (genel/tema/aşamalar/vitrin); tüm sayfalar `loadManaged` ile aynı kapıdan geçer.
**Veri modeli:** `event_stages` UNIQUE(etkinlik,tür)+CHECK(tür, bitiş≥başlangıç); `event_showcase_items` tek tablo + tür CHECK'leri (SSS'de yanıt zorunlu, https adres, sıra aralığı); `event_theme_versions` append-only (UPDATE/DELETE tetikleyicisi; FK RESTRICT). Vitrin bir SUNUM verisidir, `users`'a bağlı değil: vitrinde görünmek yetki vermez, kişisel veri sızdırmaz.
**Güvenlik:** Kayıt işlemlerinde etkinlik kimliği istemciden değil KAYITTAN okunur (başka etkinliğin kaydı = 404, IDOR testli); geri yüklemede sürüm başka etkinliğe aitse 404; tür başına 40 kayıt tavanı eşzamanlı eklemede de aşılmaz (`pg_advisory_xact_lock`, testli); herkese açık sayfa yalnızca görünür kayıtları gösterir; metinler React ile kaçışlanır, bağlantılar `rel="noopener noreferrer nofollow"`, görseller `referrerPolicy=no-referrer`; arka plan adresi `encodeURI` ile CSS'e girer.
**Bilinen sınırlılık:** Görseller harici https adresi (yükleme Faz 3'te); sponsor logosu doğrulanmıyor (yalnızca https biçimi); aşamalar arası çakışma denetlenmiyor (PDF istemiyor).
**Canlı değişiklik provası:** Yeni vitrin türü (örn. "partner") = `SHOWCASE_KINDS` + migrasyonda CHECK + `labels.ts` satırı; vitrin sayfası türleri döngüyle çizer.

## Faz 3 / dilim 1 — Dosya altyapısı (`files`) — 2026-12-08
**Ne yaptık:** Tüm dosya işlemlerinin geçeceği tek modül: depolama arayüzü, içerik denetimi, kota, yetkili indirme (PDF 24; kabul 06, 19 için temel).
**Mimari:** `FileStorage` arayüzü (put/get/delete); diskli sunucuda `LocalDiskStorage`, Vercel'de `DatabaseStorage` (bytea) — `getStorage()` tek değişim noktası, iş mantığı depoyu bilmez. Yükleme: doğrula → depoya yaz → meta veriyi transaction'la kaydet; kayıt başarısızsa içerik geri alınır. Neden Vercel'de bytea? Disk kalıcı değil ve demo dosyaları küçük; ek hizmet ve hesap gerekmez. Bedeli: yedek ve sorgu yükü büyür, sınır 1 GB. Büyürse aynı arayüze Blob/R2 yazılır.
**Veri modeli:** `files` (sahip, etkinlik, amaç, görüntüleme adı, **tespit edilen** tür, boyut, sha256, `storage_key` UUID UNIQUE, yumuşak silme) + CHECK'ler (amaç/tür listesi, boyut ≤ 100 MB mutlak tavan, sha256 biçimi).
**Güvenlik:** Tür ilk baytlardan (uzantıya/istemci MIME'ına güvenilmez); PDF'te etkin içerik (JavaScript, OpenAction, Launch, EmbeddedFile…) reddi; çift uzantı ve uzantı–içerik uyuşmazlığı reddi; ad yalnızca görüntüleme metni (yol/ad depoya girmez, anahtar UUID, `../` yapısal olarak imkânsız, `wx` ile üzerine yazma yok); kota kullanıcı başına danışma kilidi altında (eşzamanlı yüklemede aşılmaz, testli); indirme yetki kontrollü (sahip veya o etkinliğin yetkilisi; diğerleri 404, var olmayan ile ayırt edilemez), `attachment` + `nosniff` + `sandbox` CSP, başlıkta orijinal ad yok; içerik sha256 ile doğrulanır; yetkilinin görüntülemesi denetim kaydında (dosya adı kayda girmez).
**Bilinen sınırlılık:** PDF taraması ham nesne adlarına bakar (sıkıştırılmış akış içindeki betik görülmez; bu yüzden satır içi gösterim yok); yetim dosya/saklama temizliği cron'u ve Blob/R2 uygulaması sonraki dilimlerde (KRITIK-NOTLAR).
**Canlı değişiklik provası:** Yeni dosya türü (örn. WebP) = `FILE_TYPES` + `detectType` + migrasyonda CHECK; yeni amaç = `FILE_PURPOSES` + `REVIEWER_ACTION` satırı.

## Faz 3 / dilim 2 — Kayıt ve başvuru (`applications`) — 2026-12-08
**Ne yaptık:** BAÜN e-postasıyla kayıt ve etkinlik başvurusu (PDF 01, 03; kabul 01, 06, 19).
**Mimari:** `app → actions → service → repo → db`; başvuru servisi dosya servisini çağırır, depoyu bilmez. Transkript ayrı uçtan yüklenir (route handler: Origin kontrolü → oturum → etkinlik → boyut ön kontrolü → sınırlı okuma → servis), başvuru formu yalnızca dosya kimliğini taşır.
**Veri modeli:** `applications` UNIQUE(etkinlik,kullanıcı) + kısmi UNIQUE(etkinlik,öğrenci no) (geri çekilen/reddedilen hariç) + UNIQUE(transkript dosyası); durum/kategori/not/GitHub/portfolyo/metin uzunluğu CHECK'leri. Mükerrer engeli uygulamada değil veritabanında: çift tıklama yarışında ikinci ekleme unique ihlaliyle düşer, kullanıcıya nedene göre mesaj verilir.
**Güvenlik:** Pencere ve saat sunucudan; transkript sahipliği (başkasının dosya kimliği başvuruya bağlanamaz); dosya yükleme saatlik hız sınırı; kayıt yanıtı hesap var/yok ayırt ettirmez; yalnızca izinli alan adları; portfolyo yalnızca https, GitHub girdisi normalize edilir.
**Bilinen sınırlılık:** Form alanlarının etkinlik bazlı zorunluluk ayarı ve fakülte/bölüm yönetim ekranı dilim 3.2b'de.
**Canlı değişiklik provası:** Yeni zorunlu alan = şema + `applicationSchema` + form + migrasyonda CHECK; yeni kategori = `CATEGORIES` sabiti + CHECK.

## Faz 3 / dilim 3.2b, 3.3, 3.4 — Dinamik alanlar, seçim ve kabul (`applications`, `selection`, `admissions`) — 2026-12-08
**Ne yaptık:** Dinamik başvuru alanı zorunluluğu + fakülte/bölüm yönetimi + yetim transkript cron temizliği (3.2b); aday değerlendirme, bağımsız organizatör puanları/özel notlar, dinamik kriter/ağırlık, 2.–3. sınıf ve önceki ret önceliği, GitHub API değerlendirmesi, asil/yedek sıralama, gerekçeli manuel seçim, güvenli CSV (3.3); eş zamanlı kontenjan kilidiyle kabul daveti, outbox e-posta, onay/ret, otomatik `participant` rolü, süre dolumu ve yedekten çağırma (3.4) (PDF 03–05; kabul 02, 03, 04, 21).
**Mimari:** `selection` ve `admissions` kendi şema/repo/servis/action katmanlarında; `applications → files` tek yönlü bağımlılığı korundu (yetim dosya temizliği `applications` üzerinden `files.purgeSystemFile` çağırır). GitHub API (`github.ts`) zaman aşımı + 1 yeniden deneme + enjekte edilebilir `fetch` kullanır, hata fırlatmaz.
**Veri modeli:** `selection_criteria`, `application_evaluations` (UNIQUE başvuru+değerlendirici), `github_snapshots` (önbellek + hata kaydı), `selection_decisions` (CHECK: manuel kararda gerekçe ≥5 karakter zorunlu); `admission_offers` (UNIQUE başvuru, kategori/durum CHECK).
**Güvenlik:** Tüm değerlendirme ve kabul uçları etkinlik kapsamlı `application.review` ister (yetkisiz/başka etkinlik → 404); özel organizatör notları yalnızca inceleme servisinden döner, adaya asla gitmez; CSV dışa aktarma formül enjeksiyonuna (`=+-@`) karşı hücre başı tek tırnakla korunur; eş zamanlı kabulde kategori bazlı `pg_advisory_xact_lock` ile kontenjan aşımı imkânsızdır (kabul 02); kabul kaydı ile outbox e-postası aynı transaction'dadır (kabul 04).
**Canlı değişiklik provası:** Yeni öncelik bonusu = `settings-catalog.ts` satırı + `computeFinalScore` parametresi; yeni onay süresi = `admissions.confirm_hours` ayarı (kod değişikliği gerekmez).

## Faz 4 — Eğitim kampı, yoklama, ücret ve yaratıcı girdiler (`training`, `attendance`, `payroll`, `creative`) — 2026-12-08
**Ne yaptık:** Eğitim oturumları, çoklu eğitmen, materyal/S&C/değerlendirme (PDF 06); imzalı süreli QR ve manuel yoklama + devam oranı (PDF 08); tarife, onay kilidi, denetimli düzeltme ve kişi bazlı hakediş (PDF 07); son tarihe kadar düzenlenebilen gizli yaratıcı girdiler (PDF 09). Kabul 08, 09, 16, 17, 18 ✅.
**Mimari & Güvenlik:** QR jetonları `AUTH_SECRET` ile HMAC-SHA256 imzalanır ve `timingSafeEqual` + sunucu `Clock` ile doğrulanır (süresi dolmuş/tahrif edilmiş QR reddedilir — kabul 08); mükerrer yoklama DB `UNIQUE(session_id, user_id)` ile eş zamanlı taramada da engellenir (kabul 09). Onaylı/ödenmiş hakediş satırı değiştirilemez (kabul 16), yalnızca `payroll_adjustments` tablosuna gerekçeli append-only kayıt + `audit_log` eklenir (kabul 17). Eğitmenler yalnız kendi `user_id` hakedişlerini görür, başkasınınki 404 döner (kabul 18). Yaratıcı girdiler takım kurulana dek diğer katılımcılara 404 döner.
**Canlı değişiklik provası:** Kavram/renk sayısı, QR geçerlilik süresi ve varsayılan saatlik ücretler `settings-catalog.ts` üzerinden yönetim panelinden değişir.

## Faz 5 — Takımlar, Game Jam ve İzole HTML5 Oyun Yayını (`teams`, `jam`, `submissions`) — 2026-12-08
**Ne yaptık:** Dengeli + tohumlu takım algoritması, üye taşıma/çıkarma + geçmiş; zamanlı tema açılışı, süre uzatma, görev/devlog/destek; güvenli ZIP açıcı, sürümlü oyun teslimi ve ayrı `GAME_ORIGIN` + sandbox iframe yayını (PDF 10–12, 24; kabul 10–13, 23 ✅).
**Mimari & Güvenlik:** Takım üyeliği oturumda önbelleğe alınmaz, her yazma isteğinde canlı DB (`left_at IS NULL`) kontrol edilir (kabul 12). Yarışma teması `reveal_at` öncesinde sunucu katmanında `null` döner; organizatör önizlemesi `jam.theme.peek` olarak denetlenir (kabul 11). HTML5 ZIP açıcı harici paket olmadan `zlib.inflateRawSync({ maxOutputLength })` ile gerçek açılmış bayt sayar (zip bombası koruması), her dosya rastgele UUID anahtarla `FileStorage`'a yazılır. `src/proxy.ts` ana host'ta `/g/*` yolunu 404 ile kapatır; `/g/[versionId]/[...path]` sabit MIME + `nosniff` + `sandbox allow-scripts ...` (`allow-same-origin` YOK) döner (kabul 23).
**Canlı değişiklik provası:** Takım büyüklüğü, asgari tasarımcı/programcı sayısı ve maksimum paket boyutu `settings-catalog.ts` üzerinden değişir.

## Faz 6 — Jüri Değerlendirmesi ve Halk Oylaması (`judging`) — 2026-12-08
**Ne yaptık:** Dinamik kriter/ağırlık seti (toplam=100 + kilit), çıkar çatışması kontrollü jüri atama, onaylı puan kilidi, eşitlik bozma (ağırlıklı skor → medyan → halk oyu → erken kesinleştirme), çoklu ödül, planlı sonuç açıklama ve eş zamanlı halk favorisi oylaması (PDF 13; kabul 14, 15, 24 ✅).
**Mimari & Güvenlik:** Kriter seti ilk puan girişinde kilitlenir; kilitli kriter ve onaylı puan değişiklikleri hem serviste hem PostgreSQL tetikleyicilerinde (`0013_judging_guards.sql`) engellenir (kabul 14–15). Başkasının `evaluationId`'sine yazma 404 döner. Halk oylaması sayaç tutmaz, `UNIQUE(event_id, user_id)` + `INSERT … ON CONFLICT DO NOTHING` + `COUNT(*)` ile eş zamanlı yarışta kayıp güncelleme imkânsızdır (kabul 24); denetim kaydına `gameId` yazılmaz (oy gizliliği).
**Canlı değişiklik provası:** Yeni ödül türü veya ek kriter doğrudan veritabanı/panel üzerinden eklenir; toplam 100 kuralı atomik olarak korunur.

## Faz 7 & Faz 8 — Duyuru, Sertifika, Medya, Bütçe, Arşiv ve Raporlar — 2026-12-08
**Ne yaptık:** Planlı/tekil duyuru dağıtımı (`notifications`), 128-bit QR doğrulamalı PDF 1.4 sertifika + anlık iptal (`certificates`), moderasyonlu medya ve canlı duvar (`media`), kuruş bazlı bütçe + `payroll` maliyet entegrasyonu (`budget`), sabitlenmiş temalı kişisel verisiz kalıcı arşiv (`archive`), huni + SVG grafik + yıllar arası raporlama (`reports`) ve `docs/SECURITY.md` (STRIDE/ASVS) + yedekleme betikleri (PDF 14–19; kabul 20 & 22 ✅ — **24/24 tamamlandı**).
**Mimari & Güvenlik:** Sertifika doğrulama kodu 128-bit rastgele entropi taşır; iptal sonrası `/sertifika/[kod]` anında GEÇERSİZ döner ve PDF indirmesine `GECERSIZ / IPTAL EDILDI` damgası basılır (kabul 22). Arşivleme anında `archived_theme_version_id` sabitlenir ve arşivli etkinliğin teması değiştirilemez (kabul 20); arşiv sorguları açık sütun listeleriyle çalışarak öğrenci no/e-posta/telefon/bütçe sızdırmaz. Bütçe giderleri silinmez (`is_void=true` + gerekçe + denetim).
**Canlı değişiklik provası:** Sertifika teslim koşulu `certificate.require_submission` ayarıyla panelden açılıp kapatılır.

## Panel arayüzü: süreç parkuru ve sağ panel — 2026-12-22
- **Şimdi ekranı** (`panel/etkinlik/[slug]/_simdi/*`, sahne `components/panel/SceneStrip.tsx`, çizim `lib/pixel/scene.ts`): her rol önce sıradaki işini görür; sahnedeki bayraklar ve takımlar (gündüz tekne, gece rüzgâr gülü) gerçek veriyi gösterir. Aşama `modules/events/progress.ts` içindeki saf fonksiyonla tarihlerden hesaplanır (arşiv/sonuç açık → 5; jam bitti → 4; jam → 3; eğitim → 2; son başvuru geçti → 1; yoksa 0). Birim testli, sabit tarih yok.
- **Yetki:** menü yalnızca kullanıcının yetkili olduğu sayfaları gösterir (`eventNav`); asıl denetim yine her sayfada `requireCan`.
- **Sağ panel:** `basvurular/@detay/(.)[id]` kesen rota. Listeden tıklanınca aday panelde, adres doğrudan açılınca tam sayfada gelir; ikisi de aynı `ReviewDetail` bileşenini, dolayısıyla aynı yetki denetimini kullanır.
- **Canlı değişiklik provası:** yeni bir durak adı `PHASES` dizisinden, bir sayfanın durağı `eventNav.tsx` içindeki `stage` değerinden değişir.


## Denetim turu: eksik maddeler — 2026-12-23
**Ne yaptık:** Şartnameyle kod tek tek karşılaştırıldı; ✅ görünen maddelerdeki eksikler de kapatıldı (PDF 01–21, 25, 27). Ayrıntı: `CHANGELOG.md`.
**Mimari:** Zamana bağlı işler tek yerde (`src/jobs.ts`); Vercel'de cron ucu, kendi sunucusunda uygulama içi zamanlayıcı aynı fonksiyonu çağırır. İşler yinelenebilir; danışma kilidi iki sunucunun aynı anda çalışmasını önler.
**Veri modeli:** `application_questions`, `email_templates`, `media_tags` (kişi **veya** takım, CHECK), `certificate_templates`, `organizer_tasks`, `equipment_loans`, `meals`. Stok aşımı servis (satır kilidi) **ve** tetikleyiciyle engellenir.
**Güvenlik:** Yüklenen görseller içerik denetiminden geçer ve görme yetkisi olmayana 404 döner; yazma işlemlerinde kullanıcı başına hız sınırı; organizatör artık başkalarının e-postasını listeleyemez.
**Ders:** `datetime-local` saat dilimi taşımaz; sunucu UTC'deyse 3 saat kayar. Tek yardımcı (`localDate`) ile çözüldü.
**Bilinen sınırlılık:** `SECURITY.md` §4; canlı dağıtım yok.
**Canlı değişiklik provası:** Yeni hatırlatma = `jobs.ts`'te bir `ReminderSource` yazıp `REMINDER_SOURCES`'a eklemek. Yeni belge türü = `CERTIFICATE_KINDS` + etiket/metin + migrasyonda CHECK.

## Site incelemesi: arşiv kilidi, örnek giriş, form hataları — 2027-01-01
**Ne yaptık:** Site yedi rolle gezildi, 20 bulgu düzeltildi (`docs/PLAN/09-site-incelemesi-2027-01-01.md`).
**Arşiv kilidi:** Kilit ekranda değil serviste. Her yazma işlemi yetkiden hemen sonra `assertNotArchived` çağırır. Test kilidi kapatınca 35 işlemde de düşüyor, yani gerçekten kilidi sınıyor.
**Örnek giriş:** Hoca parolasız gezebilsin diye var. Ayar yanlışlıkla gerçek kurulumda açık kalırsa uygulama hiç başlamaz; "unutmayız" demek yerine makineye denetlettik.
**Form hataları:** Servis bütün alan hatalarını birlikte döndürür (`AppError.fields`); ekran yalnızca gösterir. Böylece kural tek yerde durur.
**Ders:** Düğmeyi göstermek yetmez. Basılamıyorsa nedeni yanında yazmalı; geri alınamıyorsa önce sonucu göstermeli.
**Canlı değişiklik provası:** yeni bir örnek rol `src/lib/tour.ts` ve `identity/demo.ts` listelerine birer satırdır.
