# BAÜN Oyun Geliştirme Kampı ve Game Jam Yönetim Platformu

Balıkesir Üniversitesi · Bilgisayar Mühendisliği · İleri İnternet Programlama dönem projesi.
Kamp ve Game Jam etkinliklerini başvurudan arşive kadar yöneten, yıllar içinde yeniden kullanılabilen, yapılandırılabilir web uygulaması.

- Yol haritası: [`docs/ROADMAP.md`](docs/ROADMAP.md)
- Tasarım yönü: [`docs/DESIGN.md`](docs/DESIGN.md)

## Hızlı başlangıç

Gereksinimler: Node 22+, Docker (veya yerel PostgreSQL 16).

```bash
npm install
cp .env.example .env
docker compose up -d      # Postgres + Mailpit
npm run dev               # http://localhost:3000
```

| Komut | Açıklama |
|---|---|
| `npm run typecheck` / `lint` | Tip ve stil denetimi |
| `npm test` | Birim/entegrasyon testleri (Vitest) |
| `npm run e2e` | Uçtan uca testler (Playwright) |
| `npm run db:generate` / `db:migrate` | Drizzle migrasyonları |

## Kural
Gerçek öğrenci verisi, sır veya `.env` repoya girmez; geliştirme ve testte yalnızca sentetik veri kullanılır.
