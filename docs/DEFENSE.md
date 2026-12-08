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
