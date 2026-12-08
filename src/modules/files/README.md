# Dosya depolama ve güvenliği (`files`)

- **PDF maddeleri:** 24 (ve 03'teki transkript, 12'deki oyun dosyası için altyapı)
- **Faz:** 3 / dilim 1 ✅ (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** İçerik denetimi (`inspect.ts`: magic bytes, etkin içerik, ad, boyut), depolama arayüzü (`storage.ts`), kota + kayıt (`service.ts`), yetkili indirme (`/api/files/[id]`), silme.
- **Kural:** Başka modül dosyayı YALNIZCA `storeUpload` / `openFile` / `deleteFile` ile alır/verir; depoya ve `files` tablosuna doğrudan dokunmaz. Yeni dosya amacı `schema.ts`'te amaç listesine ve `service.ts`'te `REVIEWER_ACTION`'a eklenir.
- **Testler:** `src/modules/files/inspect.test.ts`, `tests/integration/files.test.ts`. Kabul 06, 19. Bkz. `.claude/skills/secure-uploads`.
