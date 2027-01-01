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
| `STORAGE_DRIVER` | `disk` ya da `db`; boşsa Vercel'de `db`, başka yerde `disk` |
| `UPLOAD_DIR`, `UPLOAD_USER_QUOTA_MB` | dosya klasörü (`disk` iken, kalıcı disk) ve kota |
| `CRON_SECRET` | dış zamanlayıcı kullanılacaksa |
| `SCHEDULER` | `off` verilirse uygulama içi zamanlayıcı çalışmaz |
| `DEMO_LOGIN` | `1` iken "Siteyi gez" açılır: **herkes parolasız örnek hesaplara girer** (§5). Gerçek kurulumda boş |
| `GITHUB_TOKEN` | isteğe bağlı |

## 3. Kendi sunucusunda (VPS) yayınlama
Dosyalar varsayılan olarak yerel diske yazıldığı için kalıcı diski olan bir sunucu gerekir.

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

## 4. Vercel + Neon ile yayınlama
Vercel siteyi çalıştırır, Neon PostgreSQL veritabanını tutar. İkisinin de ücretsiz planı yeter. **Yayında (1 Ocak 2027):** https://bauntek-game-jam.vercel.app, oyunlar https://bauntek-game-jam-oyun.vercel.app. İlk yayın elle yapıldı (`vercel deploy --prod`); GitHub üzerinden kendiliğinden yayın henüz açılmadı (4. adım).

**Vercel'de kendiliğinden değişenler** (`VERCEL` değişkenine göre)
| Konu | Kendi sunucusunda | Vercel'de |
|---|---|---|
| Yüklenen dosyalar | `UPLOAD_DIR` klasörü | `file_contents` tablosu (`STORAGE_DRIVER=db`) |
| Dosya sınırı | etkinlik ayarı (oyun en çok 100 MB) | en çok 4 MB; Vercel 4,5 MB üstünü almaz |
| Zamanlı işler | uygulama içinde dakikada bir | `vercel.json`, günde bir (ücretsiz planın sınırı): planlı duyuru ve hatırlatma gecikebilir |

**Yayın hattı** (`.github/workflows/ci.yml`, `scripts/vercel-deploy.sh`): `main` değişince bütün kontroller çalışır → yeni sürüm kimsenin görmediği bir adrese kurulur ve göçler uygulanır → `/api/health` yoklanır → canlıya alınır → canlı adres yoklanır, cevap yoksa önceki sürüme dönülür.

> **Göç kuralı:** Geri dönüş yalnızca kodu geri alır, veritabanını almaz. Göçler bu yüzden eski kodu bozmamalı: tablo ve sütun eklenir; silme ve ad değiştirme, eski kod yayından kalktıktan sonraki bir yayında yapılır.

**Bir kez yapılacaklar**
1. Vercel ve Neon hesabı aç; Vercel'de `bauntek-game-jam` projesini oluştur, Neon veritabanını Frankfurt bölgesinde bağla (`DATABASE_URL`, `DATABASE_URL_UNPOOLED` gelir).
2. Projeye iki adres ver: site ve oyunlar (`GAME_ORIGIN`). İkisi de aynı projeye bağlanır.
3. Vercel'de ortam değişkenlerini yaz: `AUTH_SECRET`, `CRON_SECRET`, `APP_URL`, `GAME_ORIGIN`, `ALLOWED_EMAIL_DOMAIN`, `SMTP_*`. E-posta sağlayıcısı yoksa `SMTP_HOST=localhost` yazılır: e-posta gitmez, yeni kayıt etkinleştirilemez, yalnız hazır hesaplar girer.
4. GitHub deposunda gizli `VERCEL_TOKEN`; değişken olarak `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `SITE_URL`. En son `DEPLOY_ENABLED=true`; o yazılana kadar yayın adımı atlanır.
5. Örnek veri: `STORAGE_DRIVER=db SEED_PASSWORD=<yeni parola> npm run db:seed` (Neon adresiyle). README'deki parola herkese açık olduğundan canlıda **kullanılmaz**.
6. Hoca gezebilsin diye: `DEMO_LOGIN=1` ve `ALLOWED_EMAIL_DOMAIN=baun.edu.tr,demo.example`. `demo.example` yoksa uygulama bilerek başlamaz.

## 5. İlk yönetici ve örnek veri
`npm run db:seed` **yalnızca sentetik** 3 etkinlik ve demo hesapları oluşturur. Demo parolası herkesçe bilinir; gerçek veri tutulacak bir sunucuda seed çalıştırılmaz veya demo hesapları pasifleştirilir.

**Gösterim sitesi (`DEMO_LOGIN=1`):** ziyaretçi örnek yönetici olarak kayıt değiştirebilir, etkinliği arşive kaldırabilir. Örnek hesapların parolası değiştirilemez, hesapları kapatılamaz. Sıfırlamak için boş veritabanına göç + seed çalıştırılır. Gerçek öğrenci verisi ve gerçek e-posta gönderimi (`SMTP_*`) bu siteye bağlanmaz. Değerlendirme bitince değişken silinir.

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
