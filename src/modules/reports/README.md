# Yönetim paneli ve raporlar (`reports`)

- **PDF maddeleri:** 19
- **Faz:** 8 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Başvuru/kabul/ret, fakülte/bölüm/sınıf, programcı/tasarımcı, tekrar başvuru, devam, eğitim saati, eğitmen hakedişi, takım teslimleri, jüri ilerlemesi, sonuçlar, bütçe, yıllar arası karşılaştırma; grafik/tablo/filtre; Excel/CSV, PDF çıktı.
- **Kurallar / testler:** Sunucu tarafı filtre/sıralama/sayfalama. Dışa aktarma `audit` kaydına düşer; yalnızca yetkili roller.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
