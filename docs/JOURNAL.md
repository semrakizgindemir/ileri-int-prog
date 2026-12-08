# Geliştirme günlüğü

Kısa, tarihli kayıt: ne yapıldı, ne karar verildi, sırada ne var. Her çalışma oturumunun sonunda en üste yeni girdi eklenir. Ayrıntılı savunma anlatımı `DEFENSE.md`'de, kalıcı "unutma" listesi `KRITIK-NOTLAR.md`'de.

## 2026-12-08 — Faz 1 bitti
- Yapıldı: kimlik/oturum, aktivasyon ve parola sıfırlama, e-posta kuyruğu (outbox + cron), hesap sayfası, kullanıcı yönetimi, etkinlik üyeleri/roller, denetim kaydı. 56 birim/entegrasyon + 11 e2e test; kabul 05 ve 07 ✅.
- Kararlar: kendi ince oturum katmanı (Auth.js değil); öğrenci doğrulama = BAÜN e-postası + transkript; jeton ham haliyle DB'de tutulmaz; yetkisiz erişim 404.
- Ders: sunucu sayfası istemci dosyasındaki fonksiyonu çağıramaz → ortak yardımcılar `roles.ts` gibi düz dosyada.
- Sırada: Faz 2 (etkinlik, tema, ayarlar). Önce `KRITIK-NOTLAR.md`'yi oku.

## 2026-12-07/08 — Faz 0 (iskelet)
- Next.js 16 + Drizzle/Postgres iskeleti, "Dino Run" tasarımı, skill'ler, CLAUDE.md, CI, dokümanlar.
