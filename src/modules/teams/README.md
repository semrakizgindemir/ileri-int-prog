# Takım oluşturma (`teams`)

- **PDF maddeleri:** 10
- **Faz:** 5 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Yapılandırılabilir takım sayısı/büyüklüğü/dağılım, dengeli + rastgele atama (tohumlu), ön izleme, yeniden oluşturma, gerekçeli manuel değişiklik, geçmiş; takım adı/logo/profil/üye listesi/çalışma alanı; ayrılan üyenin yeniden düzenlenmesi.
- **Kurallar / testler:** Yetersiz tasarımcıda tutarsız takım üretilmez (kabul 10). Ayrılan üyenin yetkileri güncellenir (kabul 12). Algoritma saf fonksiyon + birim test.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
