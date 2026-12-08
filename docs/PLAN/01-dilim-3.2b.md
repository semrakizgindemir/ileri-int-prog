# Dilim 3.2b — Başvuru formu ayarları, katalog yönetimi, bakım

Önkoşul: `00-GENEL.md` §4.1 (ayar türleri), §4.3 (cron kapısı), §4.4 (durum makinesi) önce yapılır. PDF 03 ("dinamik alan ve zorunluluk ayarları", "fakülte/bölüm listeleri"), PDF 20, PDF 24 (yetim dosya/saklama).

## A. Altyapı işleri (önce)
1. **Ayar türleri** (§4.1) + `event_settings.value` → `jsonb` migrasyonu (`0007_settings_jsonb.sql`). Eski satırlar `to_jsonb(value)`. Kataloğa tür alanı. `SettingsForm`'u türe göre çiz. Test: enum dışı reddedilir; mevcut `quota.programmer` okuması bozulmaz.
2. **Cron kapısı** `lib/cron-auth.ts`; `/api/cron/outbox` ona taşınır; test: secret yok → 401, yanlış → 401, doğru → 200.
3. **Durum makinesi** `lib/state-machine.ts` + başvuru geçiş tablosu (00-GENEL §5). `applications/service.ts` içindeki durum değiştiren her yer `assertTransition` kullanır. Migrasyon: `applications_status` CHECK'ine `declined`, `expired`.
4. **Uzatmalı sınıf etiketi:** `applications.grade` CHECK zaten `0..6`. Anlam: `0` hazırlık, `1–4` sınıf, `5` = "4. sınıfı tamamladı, mezun olamadı (uzatmalı)", `6` = "2+ yıl uzatmalı". Formdaki seçenek etiketleri `applications/labels.ts`'te: `0 Hazırlık`, `1..4`, `5 4+ (uzatmalı)`, `6 4++ (2+ yıl uzatmalı)`. Bu alan **beyan**dır; sınıf ≥ 5 ise forma "uzatmalı öğrenci beyanı" notu gösterilir. (Seçimde bkz. 3.3 §4.)

## B. Dinamik form alanları
**Kural:** çekirdek alanlar (ad soyad, öğrenci no, fakülte, bölüm, sınıf, GPA, kategori, transkript) **kapatılamaz/isteğe bağlı yapılamaz** (seçim bunlara dayanır). Yapılandırılabilen yerleşik alanlar: `phone`, `github_url`, `portfolio_url`, `motivation` (varsa; şemada ne var ise önce `applications/schema.ts`'i oku). Ek olarak etkinlik başına **özel alanlar**.

**Tablolar** (`applications/schema.ts`):
- `application_field_settings`: `event_id` FK, `field_key` text, `mode` text CHECK in (`required`,`optional`,`hidden`); PK(event_id, field_key). Yalnızca beyaz listedeki anahtarlar (`CONFIGURABLE_FIELDS` sabiti; CHECK de bunu zorlar).
- `application_custom_fields`: `id`, `event_id`, `key` (slug `^[a-z][a-z0-9_]{1,31}$`, UNIQUE(event_id,key)), `label` text (1–80), `kind` CHECK in (`text`,`choice`), `options` jsonb null (choice için 2–10 seçenek, her biri 1–60 karakter), `required` bool, `active` bool, `sort_order` smallint. Etkinlik başına en fazla 8 özel alan (advisory lock + sayım; test eşzamanlı eklemede aşılmaz).
- `application_answers`: `application_id` FK (CASCADE değil, RESTRICT), `field_id` FK, `value` text CHECK (length ≤ 500); PK(application_id, field_id).
Başvurusu olan alan **silinemez**, yalnızca `active=false` olur (eski cevaplar korunur ama formda gösterilmez; değerlendirici ekranında "pasif alan" etiketiyle görünür).

**Servis** (`applications/form-config-service.ts`, yeni dosya):
- `getFormConfig(eventId)` → yerleşik alan modları (varsayılan: phone required, github/portfolio optional, motivation optional) + aktif özel alanlar.
- `saveFieldSettings(actor, eventId, input)` (`event.manage`), `createCustomField / updateCustomField / reorderCustomFields / deactivateCustomField` — hepsi tx + audit.
- `buildApplicationSchema(config)` (`validation.ts`): `applicationSchema`'yı **dinamik** üretir: hidden alan gönderilirse reddedilir (`.strict()`), required boşsa hata, choice cevabı seçenek listesinde olmalı. Sunucu ve istemci aynı şemayı kullanır.
- `submitApplication/updateApplication` yapılandırmayı **her istekte DB'den** okur (önbellek yok), cevapları `application_answers`'a aynı tx'te yazar.
- **Pencere açıldıktan sonra yapılandırma değişirse:** mevcut başvurular geçersiz sayılmaz; yeni mod yalnızca yeni/güncellenen gönderimlere uygulanır. Yönetim ekranı pencere açıkken "değişiklik mevcut başvuruları etkilemez" uyarısı gösterir.

**UI:** `/panel/etkinlik/[slug]/ayarlar/basvuru-formu` (organizatör): yerleşik alan modları (3'lü seçici), özel alan listesi (ekle/düzenle/sırala/pasifleştir), canlı önizleme (başvuru formu bileşeninin salt-okunur hali). `SettingsNav`'a sekme. Başvuru formu (`ApplicationForm`) config'ten çizilir (hidden gizli, required yıldızlı, özel alanlar).

**Testler** (`tests/integration/application-form-config.test.ts`): hidden alan gönderilince 400; required eksik 400; choice dışı değer 400; çekirdek alan modu değiştirilemez (400); 9. özel alan eklenemez (eşzamanlı 10 istek → toplam 8); başka etkinliğin alanına cevap 400; yetkisiz (katılımcı) 404; pasif alan formdan düşer, eski cevap korunur; yapılandırma değişince eski başvuru bozulmaz. e2e: organizatör alan ekler → başvuru formunda görünür → doldurulmadan gönderilemez.

## C. Fakülte/bölüm yönetimi (PDF 03 "listeler")
- Şema: `faculties.active`, `departments.active` bool default true (migrasyon). Silme yok; kullanımda olan kayıt yalnızca pasifleşir (FK RESTRICT + servis mesajı).
- Eylem `catalog.manage` (yalnızca sistem yöneticisi). `catalog-service.ts`: `listCatalog`, `createFaculty/renameFaculty/setFacultyActive/reorder`, aynısı bölüm için; ad benzersizliği (`uniqueConstraint` → anlaşılır mesaj); ad 2–120 karakter, kontrol karakteri yok.
- Form seçenekleri yalnızca `active` olanları getirir; mevcut başvurunun pasif fakültesi düzenleme ekranında seçili görünür.
- UI: `/panel/yonetim/katalog` (yönetici). Test: pasifleştirilen fakülte forma düşer; kullanımdaki silinemez; organizatör 404; ad çakışması mesajı.

## D. Bakım işleri (`modules/maintenance` yok; ilgili modüllerin servislerinde fonksiyon, tek cron ucu çağırır)
`/api/cron/maintenance` (günlük): 
1. `files/service.ts: cleanupOrphanFiles(clock, {olderThanHours: 24})` — amaç `transcript`, hiçbir `applications.transcript_file_id` tarafından kullanılmayan, `deleted_at` boş ve 24 saatten eski dosyaları yumuşak siler + depodan kaldırır. Eşzamanlı yüklemeyle yarışmaması için "bağlı mı" kontrolü silme `UPDATE … WHERE NOT EXISTS (…)` tek sorgusuyla. Test: yüklenip bağlanmamış 25 saatlik dosya silinir, bağlı dosya silinmez, 1 saatlik dosya silinmez.
2. Süresi dolmuş `sessions`, `one_time_tokens` (süresi 7+ gün geçmiş), 24 saatten eski `rate_limits` satırlarını siler (identity/`rate-limit` servisinde fonksiyon). Test: temizlik sonrası geçerli oturum yaşar.
3. Sonuç JSON (`{orphanFilesDeleted, sessionsDeleted,…}`) döner; sayılar dışında bilgi yok. Her adım ayrı try/catch (biri çökerse diğerleri çalışır), hata sayacı döner.
`vercel.json` cron: günlük. `KRITIK-NOTLAR`: yetim dosya + rate_limits borçlarını işaretle.

## E. Başvuru geri çekme (PDF 03 "sonuç takibi")
`withdrawApplication(actor, eventId)` (sahibi; durum `submitted|waitlisted|accepted→withdrawn`, pencere şartı yok; `accepted` ise davet iptali 3.4'te bağlanır, şimdilik `submitted` ve `waitlisted`). Onay istemli UI (iki adım). Denetim. Test: çift tıklama idempotent değil → ikinci çağrı `conflict`; yabancı başvuru 404; geri çekilenin partial unique'i öğrenci no'yu serbest bırakır (zaten kısmi indeks `withdrawn` hariç).

## Bitti
Ayar türleri çalışıyor · form config uçtan uca (UI→DB→doğrulama) · katalog yönetimi · bakım cron'u · geri çekme · testler yeşil · REQUIREMENTS 03 ✅ · JOURNAL/DEFENSE/ER güncel.
