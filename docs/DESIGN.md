# Tasarım Yönü — "Dino Run"

> Güncel renk ve tema kararları: [`DESIGN-V2.md`](DESIGN-V2.md) son bölüm. Aşağısı ilk sürümün kaydıdır.

**Konsept:** BAUNTEK afişindeki Chrome dinozoru sitenin maskotu ve rehberidir. Site, dinozorun koştuğu bir oyun dünyası gibi davranır: açılışta dinozor piksel bir duvarı parçalayarak siteyi açar, ana sayfada koşar ve kaktüslerin üstünden zıplar, süreç haritasında kaydırdıkça aşağı koşar. Yönetim panellerinde animasyon sadeleşir; "oyunsu" dil vitrin sayfalarında yoğun, panellerde ince kalır.

## Görsel dil: piksel-brütalist
Kalın 3 px çerçeveler, sert (bulanıksız) ofset gölgeler, adım adım (`steps()`) hareket, keskin köşeler. Başlıklarda piksel font, okunması gereken sayılarda ve etiketlerde mono font.

| Rol | Font |
|---|---|
| Ana başlık (marka) | Press Start 2P |
| Bölüm başlıkları, butonlar | Jersey 10 (Türkçe karakter destekli; B ve G ayırt edilir) |
| Gövde | Space Grotesk |
| Sayılar, etiketler | JetBrains Mono |

Tüm fontlar paketten yerel gelir (harici CDN yok).

## Paletler (seçici sağ üstte; tek token seti, üç doldurma)
| Palet | Kaynak | Karakter |
|---|---|---|
| **poster** (varsayılan) | Afişin renkleri: kirli beyaz, lacivert, deniz yeşili, mavi | Afişe sadık, açık |
| **night** | Afişin gece hâli | Koyu, neon vurgulu |
| **retro** | Klasik Chrome dinozoru: `#f7f7f7` + `#535353` | Monokrom nostalji |

Seçim `localStorage`'da saklanır. Karar bekliyor: hangisi varsayılan olacak, ya da etkinlik başına mı seçilecek.

## Panel ve giriş ekranları (2026-12-22)
Landing ile aynı dil (`src/app/ui.css`): yağmur paleti, Press Start 2P başlıklar, Space Grotesk metin, köşeli yüzeyler, sert gölge. Etkinlik menüsü altı duraklı parkurdur; dino etkinliğin aşamasında bekler, yalnızca aşama değişince (ve ilk girişte) yürür. Uzun süre bakılan yerler (tablo, form) sade kalır. Panelde piksel yazı yalnızca başlıklarda (Press Start 2P).

## Hareket envanteri
| Öğe | Teknik |
|---|---|
| Açılış: dinozor duvarı yıkar | canvas + rAF; blok fiziği (yerçekimi, dönüş); oturumda 1 kez, "Atla"/Esc ile geçilir |
| Koşan dinozor, kaktüsün üstünden zıplama | rAF fiziği; tıkla / Enter ile elle zıplat; ekran dışındayken durur |
| Paralaks piksel şehir + kayan zemin | CSS mask + `transform` (GPU) |
| Seviye haritasında koşan dinozor | `useScroll` + `useSpring` |
| Geri sayım, sayaçlar, kart belirmeleri | `motion` |
| Skor sayacı (HI 00026) | Chrome oyunu göndermesi |

## Çok temalı yapı (PDF 02/18/20)
Tüm renkler CSS değişkenidir (`src/app/globals.css`). Etkinliğin teması DB'den gelen token seti olarak kök elemana yazılacak; arşiv sayfaları kendi tokenlarını koruyacak. Bugünkü üç palet bu mekanizmanın ön izlemesidir.

## Erişilebilirlik
`prefers-reduced-motion` açıkken açılış hiç oynamaz, animasyonlar durur. Odak halkaları, `role="timer"`, klavyeyle zıplatma, palet düğmelerinde `aria-pressed`.

## Sonraki ekranlar
Başvuru sihirbazı (adım adım, "seviye" ilerleme çubuğu) · katılımcı paneli (görev panosu, takım odası) · yönetici paneli (sade, veri yoğun) · jüri puanlama · oyun sayfası (sandbox oynatıcı) · QR yoklama (mobil) · 404 sayfası ("dinozor kaybolmuş").

Ön izleme: `docs/screenshots/`.
