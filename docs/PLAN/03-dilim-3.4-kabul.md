# Dilim 3.4 — Kabul, davet, yedekten yükseltme (PDF 05; kabul 02, 04)

Önkoşul: 3.3 bitti (kesinleşmiş `selection_runs` + `selection_decisions`). Modül: `src/modules/admissions/`. Çağırdığı servisler: `selection` (kararlar), `applications` (durum), `identity` (üyelik atama), `notifications` (outbox), `events` (ayar).

**Not (otomatik hesap):** PDF "otomatik hesap + e-posta" der. Bizde adaylar başvurmak için zaten BAÜN e-postasıyla kayıtlı ve etkinleştirilmiş hesap sahibidir; bu yüzden "hesap" adımı = **etkinlikte `participant` rolü atamak** (davet kabulünde). Yeni sır/jeton üretilmez; davet sayfası oturum gerektirir.

## 1. Veri modeli (`admissions/schema.ts`; migrasyon `0009_admissions.sql`)
| Tablo | Sütunlar / kısıtlar |
|---|---|
| `admission_pools` | `event_id`, `category`, `capacity` int CHECK ≥ 0, `updated_at`; PK(event_id, category). Sonuç yayınlanırken kontenjan ayarından **anlık görüntü** olarak yazılır; sonradan yalnızca denetimli `setPoolCapacity` ile değişir. DB kısıtı bu tabloya karşı çalışır (ayar değişince eski davetler bozulmaz). |
| `admission_invites` | `id`, `event_id`, `application_id` FK, `user_id` FK, `category`, `kind` CHECK in (`initial`,`promoted`), `status` CHECK in (`pending`,`accepted`,`declined`,`expired`,`cancelled`), `class_bucket` smallint, `created_at`, `expires_at` timestamptz NOT NULL, `responded_at` null, `promoted_for_invite_id` FK null (hangi davetin boşalttığı yer). Kısmi UNIQUE(application_id) `WHERE status in ('pending','accepted')`. CHECK: `status in ('accepted','declined') ⇒ responded_at is not null`. |
| `admission_events` (append-only) | `id`, `invite_id`, `type` (`created`,`accepted`,`declined`,`expired`,`cancelled`,`promoted`,`email_requeued`), `at`, `actor_id` null. Tetikleyiciyle değişmez. Savunma/izlenebilirlik için. |
| `results_publications` | `event_id`, `category`, `run_id`, `published_by`, `published_at`; PK(event_id, category). İkinci yayın PK ihlali → `conflict`. |

**Kapasite tetikleyicisi (kabul 02'nin DB güvencesi):** `BEFORE INSERT OR UPDATE OF status ON admission_invites` → yeni durum `pending|accepted` ise fonksiyon `pg_advisory_xact_lock(hashtext('admission:'||event_id||':'||category))` alır; `count(*) FROM admission_invites WHERE event_id=… AND category=… AND (status='accepted' OR (status='pending' AND expires_at > now()))` (kendisi hariç) `>= admission_pools.capacity` ise `RAISE EXCEPTION 'capacity_exceeded' USING ERRCODE='23514'`. Servis bu hatayı `conflict("Kontenjan dolu")`a çevirir. (Tetikleyicide `now()` kullanımı kasıtlıdır; süre dolmuş bekleyen davet koltuk tutmaz. Servis ayrıca `Clock` ile aynı sayımı yapıp erken, anlaşılır hata verir; tetikleyici son savunmadır.) Testte süre kontrolü `expires_at` ile sınanır, FakeClock yerine tarihleri geçmişe/ileriye yazarak.

## 2. Servis (`admissions/service.ts`)
Ortak yardımcı: `withPoolLock(tx, eventId, category)` = aynı advisory kilit (tetikleyicideki anahtarla **aynı** metin).

**`publishResults(actor, eventId, category, clock)`** (`admission.publish`):
1. Kapı: `selection_runs` `finalized` var; `results_publications` yok (yoksa `conflict`); tüm kararlar mevcut.
2. Tek transaction + kilit: `admission_pools` satırı yaz (`capacity = getSetting(quota.<cat>)`); kararlar → başvuru durumları: `asil → accepted` (+ `admission_invites` `initial`, `expires_at = publishedAt + admission.response_days gün`, gün sonu 23:59 TR), `yedek → waitlisted`, `rejected → rejected`; durum makinesi (`assertTransition`); `class_bucket` kopyalanır.
3. Aynı tx'te her başvuran için `enqueueEmail`: `admission_offer` (asil: etkinlik adı + `/etkinlik/[slug]/katilim` bağlantısı + son tarih), `admission_waitlisted`, `admission_rejected` (kişisel veri/puan/gerekçe yok). Şablonları `templates.ts`'e ekle (HTML kaçışlı, düz metin alternatifi).
4. Denetim: `admission.publish` (sayılar). Commit sonrası `after(processOutbox)`.
5. **Çift tıklama/eşzamanlı yayın:** ikinci çağrı `results_publications` PK ihlaliyle `conflict`; kısmi sonuç kalmaz.
Ayar: `admission.response_days` int 1–30 (5).

**`respondToInvite(actor, inviteId, "accept"|"decline", clock)`** (`invite.respond`, kaynak sahibi; başkasının daveti **404**):
- Tx + kilit; satırı `FOR UPDATE` oku; `pending` değilse `conflict` (idempotent değil, net mesaj); `expires_at <= now(clock)` ise önce `expired` yaz → `conflict("Davet süresi dolmuş")`.
- `accept`: `status='accepted'`, `responded_at`; `identity` servisiyle etkinliğe **`participant` üyeliği** (varsa rol tekrar eklenmez; `applicant` rolü korunur); uygulama durumu `accepted` kalır; `admission_events`; denetim.
- `decline`: `status='declined'`, başvuru `declined`; koltuk boşalır → commit sonrası `expireAndPromote`.
- Başvuran yalnızca kendi davetini görür/yanıtlar.

**`expireAndPromote(eventId, clock, {category?})`** (idempotent, kilitli):
1. Kategori başına tx + `withPoolLock`. `pending ∧ expires_at ≤ now` davetleri `expired` yap (başvuru `expired`; `admission_events`).
2. `free = capacity − (accepted + pending_unexpired)`. `free > 0` ve yedek varsa döngü: sıradaki yedeği seç — `admission.promotion_mode = same_class_first` ise **boşalan koltuğun sınıf kovasından** en küçük `waitlist_rank`'li yedek, yoksa en küçük `waitlist_rank`; `score_only` ise doğrudan en küçük `waitlist_rank`. Davet yarat (`kind='promoted'`, yeni `expires_at = now + response_days`, `promoted_for_invite_id`), başvuru `waitlisted → accepted`, `enqueueEmail('admission_offer')`, `admission_events('promoted')`.
3. `free` biter ya da yedek biter → dur. Yedeği kalmayan boş koltuk için organizatöre bilgi (panelde sayaç; e-posta yok).
4. **Üç tetik noktası:** (a) cron `/api/cron/admissions` (günlük), (b) organizatör "Süresi dolanları işle" düğmesi, (c) davet sayfası ve organizatör kabul panosu açılışında **tembel** çağrı (`after()` ile; yarış güvenli olduğu için ağır değil). Süre kuralı kendisi sayfa gösteriminde `expires_at` karşılaştırmasıyla her istekte zaten uygulanır; yani cron kaçsa bile süresi dolmuş davet kabul edilemez, yalnızca yükseltme gecikir.

**Manuel işlemler** (`admission.manage`, organizatör; hepsi gerekçeli ve denetimli): `cancelInvite(inviteId, reason)` (pending → cancelled, koltuk boşalır, `expireAndPromote`), `promoteSpecific(applicationId, reason)` (yedekten belirli adayı yükselt; kapasite tetikleyicisi korur), `extendInvite(inviteId, newExpiresAt, reason)` (yalnızca pending; ≤ 30 gün), `resendInviteEmail(inviteId)` (e-postayı yeniden kuyruğa al, `admission_events('email_requeued')`; dakikada 5 sınırı), `setPoolCapacity(category, n, reason)` (n ≥ şu anki dolu koltuk sayısı).

## 3. E-posta hatasında kayıt korunur (kabul 04)
Mevcut outbox: iş kaydı ile e-posta satırı **aynı tx'te**; gönderim ayrı (`processOutbox`, üstel geri çekilme, deneme sayacı). Eklenecekler: panoda davet başına e-posta durumu (`pending/sent/failed (n deneme)`) için `notifications/service.ts: getEmailStatuses(templatePayloadKey…)` — outbox payload'ına `inviteId` yazılır (PII değil); `retryEmail(outboxId)` (kalıcı hata sonrası elle yeniden). **Test:** taşıma katmanı hata verirken `publishResults` → davetler ve başvuru durumları kalıcı, outbox `pending` ve `attempts` artıyor; taşıma düzelince `processOutbox` ile `sent`; başvuran e-posta gelmeden de `/basvuru` ve `/katilim` sayfasında sonucu görüyor.

## 4. UI
- Organizatör: `/panel/etkinlik/[slug]/kabul` — kategori başına: sonuç yayınlama (kesin tur özeti + "Yayınla" iki adımlı onay), kapasite göstergesi (dolu/bekleyen/boş), davet tablosu (durum, kalan süre, e-posta durumu, eylemler), yedek sırası, "Süresi dolanları işle", denetim akışı (`admission_events`). Sayfa açılışında tembel `expireAndPromote`.
- Başvuran: `/etkinlik/[slug]/katilim` (davet kartı: son tarih geri sayımı, **Kabul ediyorum / Vazgeçiyorum** iki adımlı onay) ve mevcut `/basvuru` durum kartı sonuçlarla (kabul edildi/yedek/olumsuz/süresi doldu). Yedek adaya sıra numarası **gösterilmez**. Kullanıcı hesabında "Bildirimlerim" şimdilik yok (Faz 7).
- Tüm metinler Türkçe; hata/boş durumlar; klavye erişimi; geri sayım `aria-live="off"` (gürültü yok), son tarih metin olarak da yazılı.

## 5. Yetki
`Action`: `admission.publish`, `admission.manage` → yalnızca `organizer` (+ sistem yöneticisi). `invite.respond` → `ownerUserId === actor.userId` ve etkinlik eşleşmesi. Eğitmen/jüri/katılımcı panelleri 404. Başvuran başkasının davetini açarsa 404.

## 6. Testler (`tests/integration/admissions.test.ts`, `tests/e2e/admissions.spec.ts`)
- **kabul 02:** kapasite 1, boş 1 koltuk, iki yedek aynı anda `promoteSpecific`/`expireAndPromote` (Promise.all) → tam bir davet oluşur, diğeri `conflict`; kapasite 1'de iki kişi aynı anda `accept` etmeye çalışsa bile (önce iki `pending` davet **doğrudan SQL ile** eklenmeye çalışılır) ikincisi **DB tetikleyicisinden** `capacity_exceeded` alır (servisi atlayan ham INSERT testi).
- **kabul 04:** yukarıdaki e-posta hatası senaryosu.
- Davet süresi: süresi dolmuş davet `accept` edilemez (cron çalışmasa da); `expireAndPromote` yedeği yükseltir, **aynı sınıf önceliği** (`same_class_first`) ve `score_only` iki modda; yedek tükenince koltuk boş kalır ve hata yok.
- `decline` → koltuk boşalır → yükseltme; `cancelInvite` → aynı.
- Çift yayın `conflict`; yayınlanmamış tur için davet yok; `reopenRun` yayınlanmışsa reddedilir.
- Durum makinesi: izinsiz geçiş (`rejected → accepted`) hata.
- Başvuran başkasının davetini kabul etmeye çalışır → 404; katılımcı `/kabul` → 404.
- Kabul edince `participant` üyeliği oluşur ve **tekrar kabul** (çift) üyeliği çoğaltmaz (UNIQUE(event,user,role) zaten); `can(actor,"event.panel.access")` artık true.
- Şablon testi: e-posta metninde puan/gerekçe/öğrenci no yok.
- e2e: organizatör yayınlar → aday giriş → `/katilim` → kabul → panel erişimi açılır; ikinci aday süresi dolmuş davetle hata görür.

## Bitti
Kabul 02, 04 ✅ · REQUIREMENTS 05 ✅ · ROADMAP Faz 3 ✅ · `docs/PLAN/AKIS.md` (akış şeması) gerçek davranışla uyumlu · DEFENSE: "eşzamanlı kabul: neden hem advisory kilit hem DB tetikleyicisi", "cron'a bağımlı olmayan süre kuralı".
