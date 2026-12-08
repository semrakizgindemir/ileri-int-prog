# Tasarım v2 — "Uyanış" (karar kaydı; henüz uygulanmadı)

v1 ("Dino Run", açık poster paleti) olduğu gibi kalır. v2 ayrı bir katmandır; kullanıcı "başla" demeden prototip/uygulama yapılmaz.

## Kullanıcının kararları (2026-12-08)
- Hikâye: uzaktan gelen dev dinozor yaklaşır, ekran sarsılır, "eski ekran" yıkılır, site açılır; dinozor sonra sitenin her yerinde rehber/maskot.
- Dinozor: **önce piksel** ile kurgu oturtulur; sonra 3B voxel denenir.
- Yıkılan şey: **hem çatlayan cam ekran hem piksel duvar** denenip karşılaştırılır.
- Palet: renk kombinasyonları **yan yana gerçek arayüz örneğiyle** görülmeden karar verilmez (aday: Magma, Kızıl çöl, Poster-gece-kızıl).
- Sıklık: ana sayfa ve etkinlik vitrinlerinde **her tam sayfa yüklemesinde** tam sahne (Atla düğmesi, Esc/tıklama); panel/form sayfalarında yok; `prefers-reduced-motion` ise hiç oynamaz.
- Ses: denenecek; varsayılan kapalı, sağ üstte açma düğmesi, otomatik çalmaz.
- **Arayüz dili bütünlüğü şart:** açılış sahnesi tek başına değil; sitedeki tüm bileşenler (düğme, kart, form, tablo, geri bildirim, boş durum) aynı dile uyarlanır. Önce token + ortak bileşen seti (`components/ui`), sonra sayfa sayfa geçiş (Faz 9; yeni sayfalar baştan token'larla yazılır).

## Prototip planı (başla denince)
1. Palet karşılaştırma sayfası: 3 palet × (düğme, kart, form, tablo, uyarı, başlık) yan yana.
2. Açılış sahnesi: piksel dinozor + perspektif ölçekleme, iki yıkım varyantı (cam / duvar), ses düğmesi; tek dosyalık HTML + ekran kaydı olarak gönderilir.
3. Onaydan sonra: token'lar, maskot bileşeni (durumlar: duruyor/koşuyor/zıplıyor/kükrüyor/uyuyor/şaşkın/kutlama), hareket kuralları, ortak bileşenlerin yeniden stillenmesi.
Kısıtlar: animasyon içeriğin üstünde bir katman (içerik SSR hazır), tembel yüklenen küçük paket, klavye/ekran okuyucu erişilebilirliği, düşük cihazda statik sürüm.

## Prototip (tur 1) — `design-lab/`
- `design-lab/palettes.html`: 3 palet yan yana (düğme, kart, form, tablo, uyarı, maskot, kontrast oranları).
- `design-lab/intro.html`: açılış sahnesi; palet / dino (yandan-poster, önden) / yıkım (cam, blok) / ses düğmeleri + zaman çubuğu. `?pal=magma|desert|poster&wall=glass|blocks&dino=side|front&ui=0&autoplay=0`.
- Üretim: `python3 design-lab/build.py` (parçalar `parts/`, şablonlar `*.tpl.html`; yazı tipleri gömülü).
- Bulgular: önden dinozor "canavar/kafatası" gibi okunuyor; yandan Chrome dinozoru (poster) anında tanınıyor. Kontrast: çizgi/kenarlık rengi (1,7–2,5:1) ve kırmızı/zemin (2,1–2,7:1) WCAG 3:1'in altında → v2'de kenarlık tokenı açılacak, kırmızı yalnızca dekoratif gölgede kalacak.
