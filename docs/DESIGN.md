# Tasarım Yönü — "Insert Coin"

**Konsept:** Game Jam bir oyun gibi deneyimlenir. Süreç bir *seviye haritası*, roller *karakter seçimi*, arşiv bir *high score* tablosudur. Yine de bir yönetim platformu olduğu için panel ekranlarında animasyon sadeleşir; "oyunsu" dil vitrin sayfalarında yoğun, panellerde ince kalır.

## Kimlik
- **Renkler (koyu varsayılan):** zemin `#070b18`, vurgu turkuaz `#2de2c4` (PDF'teki teal ile uyumlu), pembe `#ff4fa3`, skor sarısı `#ffd23f`. Açık tema ayrıca tanımlı.
- **Tipografi:** Space Grotesk (başlık/gövde), JetBrains Mono (etiket, sayaç, "terminal" detayları). Paketler yerel (`@fontsource`), harici CDN yok → KVKK/performans.
- **Dil:** piksel ızgara zemin, yüzen piksel parçacıklar, neon parlama, glitch başlık, mono etiketler (`// SEVİYE HARİTASI`).

## Hareket envanteri (uygulandı)
| Öğe | Teknik |
|---|---|
| Fareye tepki veren piksel alanı | canvas + rAF |
| Glitch başlık | CSS `clip-path` animasyonu |
| Geri sayım (haneler kayarak değişir) | `motion` `AnimatePresence` |
| Kayan anahtar kelime şeridi | CSS marquee, hover'da durur |
| Sayaç animasyonu (istatistikler) | `animate` + `useInView` |
| Kaydırdıkça dolan seviye çizgisi | `useScroll` + `useSpring` |
| Rol kartlarında 3B eğim | `useMotionValue` + spring |
| Bölümlerin belirmesi | `whileInView` |

## Çok temalı yapı (PDF 02/18/20)
Tüm renkler CSS değişkenidir (`globals.css`). Bir etkinliğin teması DB'den gelen token seti olarak kök elemana yazılır; arşiv sayfaları kendi tokenlarını korur. Tema sabitleri kaynak kodda değil yönetim panelindedir.

## Erişilebilirlik
`prefers-reduced-motion` desteklenir (CSS + canvas durur), odak halkaları, `aria-label`'lı sayaç/gezinme, koyu/açık tema, yeterli kontrast hedefi (Faz 9'da otomatik denetim).

## Sonraki ekranlar
Giriş/başvuru sihirbazı (adım adım, ilerleme çubuğu) · katılımcı paneli (görev panosu, takım odası) · yönetici paneli (sade, veri yoğun, grafikli) · jüri puanlama ekranı · oyun sayfası (sandbox oynatıcı) · QR yoklama (mobil öncelikli).

Ön izleme görüntüleri: `docs/screenshots/`.
