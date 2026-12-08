# Duyuru ve bildirim (`notifications`)

- **PDF maddeleri:** 14
- **Faz:** 7 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Etkinlik/rol bazlı duyurular, planlı yayın, uygulama içi ve e-posta bildirimi, okunma durumu, yönetilebilir e-posta şablonları, hatırlatmalar, **e-posta outbox + yeniden deneme** (Faz 3'te temeli atılır).
- **Kurallar / testler:** Dış servis kesintisi ana akışı düşürmez; gönderim durumu izlenir, başarısızlar yeniden denenir.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
