# Sponsor, kaynak ve bütçe (`budget`)

- **PDF maddeleri:** 17
- **Faz:** 7 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Sponsor (ad, logo, bağlantı, kategori, nakdi/ayni destek), etkinlik bütçesi, gelir/gider, harcama kategorileri, eğitmen maliyetinin bütçeye yansıması, envanter, takım/çalışma alanı tahsisi, yemek/ikram planı, organizatör görev dağılımı.
- **Kurallar / testler:** Maliyet `payroll`'dan okunur; burada kopyalanmaz.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
