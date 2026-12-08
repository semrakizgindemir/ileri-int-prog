---
name: db-schema-migrations
description: Veritabanı tablosu, kısıt, indeks, migrasyon, seed veya transaction yazarken kullan. Drizzle + PostgreSQL kuralları: veri bütünlüğü kısıtları, mükerrer engeli, eş zamanlılık, sentetik seed, yedekleme. "Tablo ekle", "migrasyon", "UNIQUE", "transaction" isteklerinde tetiklenir.
---

# Şema ve migrasyon kuralları (PDF 21)

- Şemalar `src/modules/<alan>/schema.ts` içinde (Drizzle). Migrasyonlar `db/migrations/` içinde **SQL dosyası olarak commit'lenir**; elle düzenlenmiş uygulanmış migrasyon yok, yeni migrasyon yazılır.
- Akış: şemayı düzenle → `npm run db:generate` → üretilen SQL'i **oku** (silme/yeniden adlandırma var mı?) → `npm run db:migrate` → test.

## Kısıtlar veritabanında olmalı (uygulama kodu yetmez)
| Kural | Çözüm |
|---|---|
| Mükerrer başvuru / yoklama / oy / üyelik | `UNIQUE (event_id, user_id)` vb. bileşik kısıt |
| Aynı kişi aynı takımda bir kez | `UNIQUE (team_id, user_id)` |
| Geçerli durum | `CHECK (status IN (...))` veya Postgres enum |
| Not/puan aralığı, süre ≥ 0, tarih sırası | `CHECK` (örn. `end_at > start_at`) |
| Yetim kayıt yok | Her ilişki `FOREIGN KEY`; silme davranışı bilinçli (`RESTRICT` varsayılan; arşiv verisi için `CASCADE` kullanma) |
| Sık sorgu / filtre / sıralama | İndeks (FK sütunları, `status`, `event_id`, tarih); `EXPLAIN` ile doğrula |
| Tek aktif kayıt gibi kısmi kurallar | Partial unique index (`WHERE status = 'active'`) |

## Transaction ve eş zamanlılık
- Birden çok tabloyu etkileyen işlem tek `db.transaction`'da. Kontenjan/oy/yoklama gibi yarışa açık yerlerde `SELECT … FOR UPDATE` veya kısıt ihlalini yakalayıp `Conflict` fırlat.
- Kabul kontenjanı: sayım + ekleme aynı transaction'da, kilitli; test: paralel iki kabul → kota aşılmaz.
- Onaylanmış kayıt (hakediş, jüri puanı, teslim sürümü) **değiştirilmez**: düzeltme yeni kayıt/versiyon + `audit_log`. Eski onaylı değer korunur.

## Tarih/zaman
Zamanı `timestamptz` (UTC) sakla; gösterimde `Europe/Istanbul`. "Şu an" testlerde enjekte edilebilir bir saatten gelir (`clock`), `Date.now()` doğrudan iş kuralında kullanılmaz.

## Yapılandırma
Kontenjan, eşik, ücret, kriter, tarih, tema gibi değerler tablolarda (`settings` / modül tabloları); migrasyonla **varsayılan** gelir, kaynak kodda sabitlenmez.

## Seed ve veri
- `db/seed/` yalnızca **sentetik** veri üretir (uydurma ad, `@example.edu.tr` e-posta, rastgele numara). Gerçek öğrenci verisi repoya/teste girmez.
- Üç örnek etkinlik seed'i: başvurusu açık · eğitim/yarışma aşamasında · tamamlanmış ve arşivlenmiş. Demo rol hesapları buradan.
- Yedekleme/geri yükleme `scripts/` altında (`pg_dump`/`pg_restore`) ve geçmiş etkinlik veri bütünlüğünü doğrulayan bir test.

## ER diyagramı
Şema değişince `docs/ER.md` (Mermaid) güncellenir.
