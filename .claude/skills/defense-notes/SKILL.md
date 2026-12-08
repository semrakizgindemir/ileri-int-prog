---
name: defense-notes
description: Bir özellik/faz bitince bireysel savunma (10 puan) için kısa mimari, veri modeli ve güvenlik notu yazmak; canlı kod değişikliği provası hazırlamak için kullan. "Savunmaya hazırlan", "not düş", "faz bitti" isteklerinde tetiklenir.
---

# Savunma notları (PDF s.7: 10 puan)

Savunmada mimari, veri modeli ve güvenlik **açıklanır**, canlıda kod değişikliği/yeni gereksinim uygulanır. Her satırdan öğrenci sorumludur. Bu yüzden her özellik bitince `docs/DEFENSE.md`'ye şu şablonla kısa not ekle (en fazla ~10 satır):

```
## <Modül/özellik> — <tarih>
**Ne yaptık:** (1–2 cümle, PDF maddesi)
**Mimari:** hangi katmanlar, neden bu ayrım / seçim ve alternatifi
**Veri modeli:** tablolar, kısıtlar, neden (UNIQUE/CHECK/FK, transaction nerede)
**Güvenlik:** hangi tehdit, hangi önlem, hangi test kanıtlıyor
**Bilinen sınırlılık:** dürüstçe (ne eksik, neden)
**Canlı değişiklik provası:** "X kuralını değiştir" nasıl yapılırdı? Hangi dosya/ayar?
```

## Canlı değişiklik hazırlığı
Sık gelebilecekler: yeni başvuru alanı, kontenjan/öncelik kuralı değişikliği, yeni rol yetkisi, ücret hesabı farkı, yeni kriter/ağırlık, devam eşiği. Yapılandırılabilir tasarımın (PDF 20) amacı bunların kod yerine ayarla yapılabilmesidir; yapılamıyorsa o nokta bir tasarım borcudur, `DEFENSE.md`'de işaretle.

## Dürüstlük
Eksik/zayıf yerleri gizleme; "bilinen sınırlılıklar" PDF 27'de zaten istenen bir doküman. Güvenlik açığını bilip yazmak, bilmeden savunmada yakalanmaktan iyidir.
