# BAÜN Game Jam Yönetim Platformu

Balıkesir Üniversitesi kamp + Game Jam yönetim sistemi; İleri İnternet Programlama dönem projesi (kaynak: `docs/Game_Jam_Donem_Projesi.pdf`). Kullanıcıyla Türkçe konuş; kod/DB adları İngilizce, arayüz metni Türkçe.

## Önce oku
`docs/ROADMAP.md` (faz sırası) · `docs/REQUIREMENTS.md` (PDF maddesi → modül) · `docs/TESTS.md` (24 kabul testi) · `docs/ARCHITECTURE.md` (klasörler, katman kuralı) · `docs/DESIGN.md`.
Kalan işlerin dilim dilim ayrıntılı planı: `docs/PLAN/README.md` (önce `00-GENEL.md`).
**Her oturumun başında** `docs/KRITIK-NOTLAR.md` (atlanmayacaklar: transkript PDF okuma, GitHub skorlama, borçlar, açık kararlar) ve `docs/JOURNAL.md` (son durum) okunur. **Her oturumun/dilimin sonunda** JOURNAL.md'ye girdi eklenir, bitenler KRITIK-NOTLAR'da işaretlenir. Veri modeli: `docs/ER.md`; savunma: `docs/DEFENSE.md`.

## Teknoloji
Next.js 16 (App Router) + React 19 + TypeScript strict · PostgreSQL 16 + Drizzle ORM · Zod · Tailwind 4 + `motion` · Vitest + Playwright. Hedef: Vercel + Neon (`docs/DEPLOY.md` §4).

## Komutlar
`npm run dev` · `npm run typecheck` · `npm run lint` · `npm test` · `npm run e2e` · `npm run db:generate` / `db:migrate` · `docker compose up -d` (Postgres + Mailpit).
Bir değişikliği bitmiş saymadan önce typecheck + lint + test + (UI ise) build çalıştır.

## Değişmez kurallar
1. **Dikey dilim:** DB → servis → yetki → UI → test. Yalnızca arayüzü olan veya sahte veriyle çalışan özellik bitmiş sayılmaz.
2. **Güvenlik sunucuda:** yetki kontrolü her istekte sunucuda (rol + etkinlik + sahiplik); kural ihlali veritabanı kısıtıyla da engellenir.
3. **Yapılandırma sabit kodlanmaz:** kontenjan, eşik, ücret, tarih, kriter, tema ayarlardan gelir.
4. **Gerçek öğrenci verisi yok:** test/seed yalnızca sentetik. Sır/`.env` repoya girmez.
5. **OBS yok:** öğrenci doğrulama = BAÜN e-postası doğrulaması + transkript incelemesi.
6. **Katman yönü:** `app → modules/*/actions → service → repo → db`; `components/` db'ye dokunmaz.
7. PDF'te olmayan özellik ekleme; belirsizse sor. Her satır savunmada açıklanacak.

## Skill'ler (`.claude/skills/`)
| Skill | Ne zaman |
|---|---|
| `gamejam-spec` | Her özelliğe başlarken/bitirirken: PDF maddesi, bitti tanımı |
| `new-module` | Modül/servis/katman eklerken |
| `secure-endpoint` | Her endpoint/action/sayfa yetkisi |
| `secure-uploads` | Dosya yükleme/indirme, HTML5 oyun |
| `db-schema-migrations` | Tablo, kısıt, migrasyon, transaction, seed |
| `write-tests` | Test yazarken, kabul testi eşlemesi |
| `dino-ui` | Arayüz/bileşen/animasyon |
| `defense-notes` | Özellik bitince savunma notu |

## Git
Geliştirme dalı: `claude/affectionate-fermat-0k9u3f`. Anlamlı, küçük commit'ler; PR yalnızca istenirse.
