---
name: new-module
description: Yeni bir iş alanı (modül) eklerken veya mevcut modüle özellik koyarken kullan. src/modules/<alan> katmanlarını (schema, repo, service, api, validation), bağımlılık yönünü ve dosya adlandırmasını uygular. "Yeni modül", "başvuru modülüne ekle", "servis yaz" gibi isteklerde tetiklenir.
---

# Modül iskeleti ve katman kuralları

Tam ağaç ve gerekçe: `docs/ARCHITECTURE.md`. Her modülün kendi klasöründe `README.md` (sorumluluk + PDF maddeleri) var; önce onu oku.

## Klasör
```
src/modules/<alan>/
  schema.ts        Drizzle tabloları (+ kısıtlar, indeksler)  → drizzle.config bu glob'u okur
  validation.ts    Zod şemaları (istemci ve sunucu ortak)
  repo.ts          SADECE veri erişimi (sorgu/yazma); iş kuralı yok
  service.ts       İş kuralları, transaction'lar, yetki çağrıları; HTTP bilmez
  actions.ts       Server action / route handler girişleri: oturum → yetki → doğrulama → service
  types.ts         Dışarı açılan tipler (gerekirse)
  ui/              Bu modüle özgü React bileşenleri (örn. başvuru formu); yalnızca `actions`/`types` import eder, `repo`/`db` asla
  *.test.ts        Birim testler (yanında); entegrasyon testleri tests/integration/
```
Sadece ihtiyaç olan dosyayı oluştur; boş dosya bırakma.

## Bağımlılık yönü (tek yön)
`app/ (sayfa, route) → modules/*/actions → service → repo → db`
- `components/` hiçbir zaman `repo`/`db` import etmez; veriyi sayfa (server component) veya action getirir.
- Bir modül başka modülün **service**'ini çağırabilir, başka modülün `repo`/tablosuna doğrudan dokunmaz.
- Döngüsel bağımlılık yok. Ortak şey gerekiyorsa `src/lib/`'e (altyapı) veya `src/modules/identity` (yetki) taşı.
- `src/lib/` altyapıdır (db istemcisi, env, hata, log, mail, depolama); iş kuralı içermez.

## Hata yönetimi
- Servis katmanı `AppError` alt sınıfları fırlatır (`NotFound`, `Forbidden`, `Conflict`, `Validation`); kullanıcıya iç ayrıntı sızmaz.
- Action/route handler hataları tek yerde (`src/lib/errors.ts`) güvenli mesaja çevirir.

## Uzun/dış işler
- Mail, PDF, toplu hesaplama istek içinde beklenmez: kuyruğa yaz (`notifications` outbox) ve cron/arka plan işi işler.
- Harici servis (GitHub API, SMTP) kesintisinde ana akış düşmez; hata kaydı + yeniden deneme.

## Adlandırma
Dosyalar kebab-case, tipler PascalCase, tablolar snake_case çoğul (`event_memberships`). Kullanıcıya görünen metin Türkçe, kod ve veritabanı adları İngilizce.

Bitirince: `new-module` iskeletini `gamejam-spec` kontrol listesiyle doğrula.
