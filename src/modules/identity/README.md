# Kimlik, roller ve yetki (`identity`)

- **PDF maddeleri:** 01, 22, 23
- **Faz:** 1 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Kullanıcı, rol, etkinlik bazlı üyelik (`event_memberships`), giriş/oturum/oturum iptali, parola özeti, tek kullanımlık geçici şifre/aktivasyon/sıfırlama jetonları, profil, hesap etkinleştirme/pasifleştirme, `can(user, action, resource)` yetki fonksiyonu.
- **Kurallar / testler:** Aynı kişide birden çok rol; yetki etkinlik ve kaynak sahipliğine bağlı. Diğer tüm modüller yetkiyi buradan sorar. Kabul testleri 05, 06, 07.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
