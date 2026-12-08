# Savunma notları

Her özellik bitince şablonla bir bölüm eklenir (`.claude/skills/defense-notes`). Savunmada mimari, veri modeli ve güvenlik anlatılır; canlı kod değişikliği ve yeni gereksinim uygulanır.

## Altyapı ve iskelet — 2026-12-08
**Ne yaptık:** Next.js + TypeScript + Drizzle/PostgreSQL iskeleti, modüler klasör yapısı, Dino Run arayüz prototipi (PDF 21, 25, 27).
**Mimari:** `app → modules/actions → service → repo → db` tek yönlü bağımlılık; altyapı `lib/`'de, iş kuralı modüllerde. Alternatif: tek `services/` klasörü — alan sınırı belirsizleşir, bu yüzden modül başına paket.
**Veri modeli:** Henüz tablo yok; şemalar modül içinde, migrasyonlar SQL olarak commit'lenir.
**Güvenlik:** Güvenlik başlıkları `next.config.ts`'te, ortam değişkeni doğrulaması `lib/env.ts`'te (sırlar repoda yok), iç hata ayrıntısı sızdırmayan `toPublicError` (birim testli).
**Bilinen sınırlılık:** CSP henüz nonce'lu değil (Faz 1); landing verisi sahte örnek (Faz 2'de DB'ye bağlanacak).
**Canlı değişiklik provası:** Yeni palet eklemek = `globals.css`'te bir `[data-palette]` bloğu + `PalettePicker` listesi.
