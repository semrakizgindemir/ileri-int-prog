---
name: gamejam-spec
description: Bir özelliğe başlamadan önce ve bitirdikten sonra kullan. PDF gereksinimini (madde no), ilgili modülü, kabul testlerini ve "bitti" tanımını (Definition of Done) bulur; docs/REQUIREMENTS.md ve docs/TESTS.md durumlarını günceller. "Şunu yapalım", "bu özellik tamam mı", "sıradaki ne" gibi isteklerde tetiklenir.
---

# Game Jam şartnamesi ve "bitti" tanımı

Kaynak: `Game_Jam_Donem_Projesi.pdf` (BAÜN, İleri İnternet Programlama). Özeti ve madde→modül eşlemesi `docs/REQUIREMENTS.md` içinde; 24 kritik kabul testi `docs/TESTS.md` içinde; faz sırası `docs/ROADMAP.md` içinde.

## Her özellikte sıra
1. `docs/REQUIREMENTS.md`'den maddeyi ve modülünü bul; `docs/ROADMAP.md`'de hangi fazda olduğuna bak. Faz sırasını atlama.
2. İlgili kabul testlerini `docs/TESTS.md`'den oku; **önce testi (veya en az test iskeletini) yaz**.
3. Dikey dilim olarak yap: veritabanı kısıtı → servis (iş kuralı) → API/server action (yetki + doğrulama) → arayüz → test.
4. Bitirince aşağıdaki kontrol listesini geç, durumları `docs/REQUIREMENTS.md` ve `docs/TESTS.md`'de güncelle, `docs/DEFENSE.md`'ye not düş (`defense-notes` skill'i).

## Bitti tanımı (hepsi evet olmalı)
- [ ] Gerçekten çalışıyor: veritabanına yazıyor/okuyor. Sahte veri, sabit dönen cevap, yalnızca arayüz **yok** (PDF s.7: bunlar tamamlanmış sayılmaz).
- [ ] Yetki sunucuda kontrol ediliyor (rol + etkinlik + kaynak sahipliği). Bkz. `secure-endpoint`.
- [ ] Girdi hem istemcide hem sunucuda aynı Zod şemasıyla doğrulanıyor.
- [ ] Kural ihlali **veritabanı seviyesinde** de engelleniyor (UNIQUE/CHECK/FK), yalnızca uygulama kodunda değil.
- [ ] İlgili kabul testi + en az bir istisna/hata senaryosu otomatik testte.
- [ ] Yapılandırılabilir değerler (kontenjan, eşik, ücret, tarih, kriter, renk…) kaynak kodda sabit değil, ayarlardan geliyor (PDF 20).
- [ ] Gerçek öğrenci verisi yok; test/seed verisi sentetik.
- [ ] Loglarda kişisel veri/sır yok; kritik işlem `audit_log`'a yazıyor.
- [ ] Arayüzde yükleniyor / boş / hata / başarı durumları var; klavyeyle kullanılabiliyor (`dino-ui`).

## Puan ağırlıkları (önceliği buradan ver)
Fonksiyonel 30 · Güvenlik 20 · Mimari 15 · UI/UX 10 · Test 10 · Git+Doküman+Canlı 5 · Savunma 10.
Güvenlik açığı olan modül tam puan almaz: açık bırakıp ilerleme.

## Kurallar
- PDF'te olmayan özellik ekleme; belirsizse kullanıcıya sor.
- OBS entegrasyonu varmış gibi davranma (öğrenci doğrulama = BAÜN e-postası doğrulaması + transkript incelemesi).
- Yapay zekâ kullanımı serbest ama savunmada her satır açıklanacak: anlamadığın kodu birleştirme, kısa gerekçe yaz.
