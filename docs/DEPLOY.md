# Kurulum, dağıtım ve yedekleme

## 1. Yerel kurulum
`README.md` → "Hızlı başlangıç". Kısaca: `npm install` ve `npm run demo` (Docker açık olmalı).

## 2. Ortam değişkenleri (`.env`, örnek: `.env.example`)
| Değişken | Açıklama |
|---|---|
| `DATABASE_URL` | üretim PostgreSQL 16 |
| `AUTH_SECRET` | en az 32 karakter, rastgele |
| `APP_URL` | sitenin `https://` adresi |
| `GAME_ORIGIN` | oyunlar için **ayrı** alan adı (çerez izolasyonu) |
| `SMTP_HOST/PORT/USER/PASS/FROM` | e-posta sağlayıcısı |
| `ALLOWED_EMAIL_DOMAIN` | canlıda yalnız `baun.edu.tr` (`demo.example` kaldırılır) |
| `UPLOAD_DIR`, `UPLOAD_USER_QUOTA_MB` | dosya deposu (kalıcı disk) ve kota |
| `CRON_SECRET` | dış zamanlayıcı kullanılacaksa |
| `SCHEDULER` | `off` verilirse uygulama içi zamanlayıcı çalışmaz |
| `GITHUB_TOKEN` | isteğe bağlı |

## 3. Kendi sunucusunda (VPS) yayınlama
Dosyalar yerel diske yazıldığı için kalıcı diski olan bir sunucu gerekir.

```bash
npm ci
npm run db:migrate
npm run build
npm start
```

HTTPS için önüne bir ters vekil konur. İki alan adı da aynı uygulamaya gider (Caddy sertifikayı kendisi alır):

```
jam.ornek.edu.tr, oyun.jam.ornek.edu.tr {
    reverse_proxy 127.0.0.1:3000
}
```

`APP_URL=https://jam.ornek.edu.tr`, `GAME_ORIGIN=https://oyun.jam.ornek.edu.tr` olmalıdır.

**Denenmedi:** bu adımlar gerçek bir sunucuda, gerçek bir alan adı ve SMTP sağlayıcısıyla henüz çalıştırılmadı (karar: şimdilik yerelde).

## 4. Vercel hakkında
Sunucusuz ortamda diske yazılamaz. Vercel'e geçmek için `FileStorage` arayüzünün Blob/R2 uygulaması yazılmalı (`getStorage()` tek değişim noktası) ve büyük oyun paketleri doğrudan depoya yüklenmelidir. Bu uygulama henüz yok.

## 5. İlk yönetici ve örnek veri
`npm run db:seed` **yalnızca sentetik** 3 etkinlik ve demo hesapları oluşturur. Demo parolası herkesçe bilinir; gerçek veri tutulacak bir sunucuda seed çalıştırılmaz veya demo hesapları pasifleştirilir.

## 6. Yedekleme ve geri yükleme
`pg_dump`/`pg_restore` (PostgreSQL istemci araçları) gerekir. Betikler `.env` okumaz; değişkenler ortamda verilmelidir.

```bash
DATABASE_URL=postgresql://... UPLOAD_DIR=./storage BACKUP_DIR=./backups bash scripts/backup.sh
```

```bash
DATABASE_URL=postgresql://... UPLOAD_DIR=./storage bash scripts/restore.sh ./backups/<tarih>
```

Geri yükleme hedefteki tabloları siler ve yeniden kurar; önce uygulamayı durdurun. Yedekler transkript ve kişisel veri içerir: şifreli ve erişimi kısıtlı bir yerde tutulmalı, `application.retention_days` süresiyle uyumlu biçimde silinmelidir.

**Deneme (2026-12-23, yerel, sentetik veri):** yedek boş bir veritabanına iki kez geri yüklendi; 74 tablonun satır sayıları ve yüklenen dosyalar birebir aynı çıktı.
