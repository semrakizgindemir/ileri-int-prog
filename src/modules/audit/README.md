# Denetim kaydı (`audit`)

- **PDF maddeleri:** 23
- **Faz:** 1 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Kritik işlemlerin (giriş, yetki değişimi, onay/ret, hakediş, puan onayı, dışa aktarma, silme) kim/ne/ne zaman kaydı.
- **Kurallar / testler:** Loga parola, jeton, öğrenci no, transkript yazılmaz. Yalnızca ekleme (append-only) tablo.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
