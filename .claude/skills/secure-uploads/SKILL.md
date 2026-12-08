---
name: secure-uploads
description: Dosya yükleme/indirme (transkript, oyun dosyası, medya, sertifika PDF'i, HTML5 oyun) yazarken kullan. Tür/içerik/boyut kontrolü, güvenli ad, özel depolama, yetkili erişim, HTML5 oyun izolasyonu. "Dosya yükle", "transkript", "oyun yayınla" isteklerinde tetiklenir.
---

# Güvenli dosya işleme (PDF 03, 12, 24)

## Yükleme
1. **Boyut:** Sunucuda sınırla (transkript ≤ 10 MB; diğerleri modül ayarından). İstemci kontrolü yetmez; akışta limit aşılınca kes.
2. **Tür:** Uzantı + istemcinin MIME'ı **güvenilmez**. Dosyanın ilk baytlarına (magic bytes) bak: PDF `%PDF-`, PNG, JPEG, WebP, ZIP… İzin listesi modül başına (transkript: PDF/JPEG/PNG).
3. **İçerik:** Zararlı dosyayı reddet: çalıştırılabilir, betik, makro, gömülü JS'li PDF, zip bombası (açılmış boyut/dosya sayısı limiti), çift uzantı (`a.pdf.exe`). Gerekirse yeniden kodla (görseli yeniden encode et).
4. **Ad:** Kullanıcı adı **asla** yol olarak kullanılmaz. Depoda rastgele ID (UUID) ile sakla; orijinal ad yalnızca veritabanında metin olarak. Yol geçişi (`../`) mümkün olmamalı.
5. **Kota:** Kullanıcı/etkinlik başına toplam depolama kotası; aşılınca reddet.

## Depolama ve erişim
- Dosyalar **web kökünün dışında / özel depoda** (yerel `UPLOAD_DIR`, canlıda Blob/R2 özel kova). Doğrudan herkese açık URL yok.
- İndirme **yetki kontrollü bir uçtan** akar: transkript yalnızca sahibi ve yetkili organizatör/jüri; ücret/belge yalnızca ilgili kişi. İmzalı, kısa ömürlü URL tercih edilir.
- Yanıt başlıkları: `Content-Disposition: attachment` (kullanıcı dosyaları satır içi çalışmasın), `X-Content-Type-Options: nosniff`, doğru `Content-Type`.
- Silme/saklama politikası: transkript seçim bittikten sonra yapılandırılabilir sürede silinir; arşivde yayınlanmaz.

## HTML5 oyunları (en riskli kısım)
- Yüklenen oyun **ana uygulama sunucusunda/origin'inde çalıştırılmaz**.
- Ayrı origin'den (`GAME_ORIGIN`, farklı alan adı/alt alan adı) statik olarak sunulur; ana oturum çerezlerine erişemez.
- Sayfada `<iframe sandbox="allow-scripts" …>` (gerekmedikçe `allow-same-origin` **yok**), `referrerpolicy="no-referrer"`, kısıtlı `allow`.
- Oyun origin'i için ayrı CSP (`default-src 'self'`, bağlantı kısıtı). Oyundan ana sayfaya `postMessage` varsa origin ve şema doğrulanır.
- Yayın yalnızca organizatör onayıyla; onaydan sonra dosya değişirse onay düşer.

## Testler (zorunlu)
Zararlı/yanlış türde dosya reddedilir · boyut aşımı reddedilir · başkasının transkriptine erişim engellenir · HTML5 oyun izole origin/sandbox'ta çalışır (kabul 19–24).
