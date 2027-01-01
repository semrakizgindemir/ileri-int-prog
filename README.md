# BAÜN Oyun Geliştirme Kampı ve Game Jam Yönetim Platformu

Balıkesir Üniversitesi · Bilgisayar Mühendisliği · İleri İnternet Programlama dönem projesi.
Kamp ve Game Jam etkinliklerini başvurudan arşive kadar yöneten, yıllar içinde yeniden kullanılabilen, yapılandırılabilir web uygulaması.

- Yol haritası: [`docs/ROADMAP.md`](docs/ROADMAP.md)
- Tasarım yönü: [`docs/DESIGN.md`](docs/DESIGN.md)
- Mimari ve klasör yapısı: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Veri modeli: [`docs/ER.md`](docs/ER.md) · yetki matrisi: [`docs/PERMISSIONS.md`](docs/PERMISSIONS.md) · API: [`docs/API.md`](docs/API.md)
- Güvenlik ve tehdit analizi: [`docs/SECURITY.md`](docs/SECURITY.md) · kurulum/dağıtım/yedek: [`docs/DEPLOY.md`](docs/DEPLOY.md)
- Test raporu: [`docs/TEST-REPORT.md`](docs/TEST-REPORT.md) · sürüm notları: [`CHANGELOG.md`](CHANGELOG.md)
- Gereksinim izlenebilirliği: [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md) · kabul testleri: [`docs/TESTS.md`](docs/TESTS.md)
- Claude Code için çalışma kuralları: [`CLAUDE.md`](CLAUDE.md) ve `.claude/skills/`

## Hızlı başlangıç

**Canlı gösterim:** https://bauntek-game-jam.vercel.app/gez (parolasız örnek girişler, bütün veriler uydurma).

Yerelde örnek verilerle gezmek için (Docker açık olmalı): `npm install`, sonra `npm run demo`. Adres: http://localhost:3000.
`demo` komutu `.env` yoksa oluşturur, veritabanını kurar, örnek verileri yükler ve sunucuyu açar.

Hesap yazmadan gezmek için üst menüden **Siteyi gez**: yedi rolle tek tıkla giriş ve ödevdeki 20 maddenin ekranları. (`.env` içinde `DEMO_LOGIN=1` gerekir; eski `.env` dosyana ekle.)

| Hesap (`@demo.example`, parola `Demo-Parola-2027!`) | Ne görür |
|---|---|
| `admin` | Bütün etkinlikler, etkinlik açma |
| `organizator` | Başvurular, seçim, takımlar, jüri, bütçe, ayarlar |
| `egitmen` | Eğitim oturumları, yoklama |
| `katilimci` | Takımı, oyun teslimi |
| `juri` | Oyun değerlendirme |

Adım adım kurulum:

Gereksinimler: Node 22.9+ (`.nvmrc`), Docker (veya yerel PostgreSQL 16).

```bash
npm install
cp .env.example .env
# Eski .env varsa GAME_ORIGIN=http://127.0.0.1:3000 olmalı; localhost:3001 ile oyunlar açılmaz
docker compose up -d --wait   # Postgres + Mailpit
npm run db:migrate        # tabloları oluştur
npm run db:seed           # sentetik demo hesapları
npm run dev               # http://localhost:3000
```

| Komut | Açıklama |
|---|---|
| `npm run typecheck` / `lint` | Tip ve stil denetimi |
| `npm test` | Birim/entegrasyon testleri (Vitest); `gamejam_test` veritabanı yoksa oluşturulur |
| `npm run e2e` | Uçtan uca testler (Playwright); ilk seferde `npx playwright install chromium`, önce migrate + seed |
| `npm run db:generate` / `db:migrate` | Drizzle migrasyonları |

## Kural
Gerçek öğrenci verisi, sır veya `.env` repoya girmez; geliştirme ve testte yalnızca sentetik veri kullanılır.
