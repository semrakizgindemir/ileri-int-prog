---
name: dino-ui
description: Arayüz, sayfa, bileşen, animasyon veya stil yazarken kullan. "Dino Run" tasarım sistemi: tokenlar/paletler, piksel-brütalist yüzeyler, fontlar, hareket kuralları, erişilebilirlik, form/hata/boş durum kalıpları. "Sayfa yap", "buton", "animasyon", "tema" isteklerinde tetiklenir.
---

# Dino Run tasarım sistemi

Güncel kararlar: `docs/DESIGN-V2.md` son bölüm. Kaynak kod: `src/app/globals.css`, `src/components/{dino,landing,ui}`.

## Token kuralı
- Renk **asla** sabit hex yazılmaz; `bg-surface`, `text-accent`, `border-[var(--border)]`, `var(--shadow-c)` gibi tokenlar kullanılır. Koyu (`yagmur`), aydınlık (`[data-mode="light"]`, yaz) ve etkinlik paletleri aynı tokenları ezer (PDF 02/20). Yeni renk gerekiyorsa önce token ekle, tuvaldeki karşılığını `lib/pixel/palette.ts` içinde güncelle. Açık zeminde sarı yazı yok: dolgu `--fill`, yazı `--accent`.
- İstisna: arşiv kartları kendi etkinlik renklerini taşır; açılış duvarı sabit lacivert/yeşildir.

## Yüzeyler ve bileşenler
- Kart: `.px-card` (3 px çerçeve + sert gölge), tıklanabilirse `.px-card-hover`. Buton: `.px-btn` + renk sınıfları. Başlık gölgesi `.px-title`.
- Köşeler keskin (yuvarlatma yok), gölge bulanık değil, hareket `steps()` ile adım adım.
- Yazı tipleri: marka başlığı `font-block` (Press Start 2P), bölüm başlığı/buton `font-pixel`, gövde Space Grotesk, **sayı/etiket/tablo `font-mono`** (pixel fontta rakamlar okunmuyor).

## Vitrin ≠ panel
- **Vitrin** (landing, arşiv, oyun sayfası): dinozor, paralaks, yoğun animasyon serbest.
- **Panel ve başvuru sayfaları**: sade yönetim paneli dili (`.ui` kapsamı, `src/app/ui.css`). Giriş ve kayıt sayfalarının arkasında sahne vardır.

## Panel dili (`.ui`)
- Yazı tipi Inter, 14 px gövde; yuvarlatılmış köşe, ince çizgi. Sınıflar: `.btn` (+ `btn-primary|danger|ghost|sm|icon`), `.input`, `.card`, `.tbl`, `.badge`, `.notice`, `.tabs/.tab`, `.hint`. `.px-*` sınıfları panelde kullanılmaz.
- Sayfa iskeleti `src/components/panel/ui.tsx`: `PageHeader` (tek h1 + sağda en fazla bir ana düğme), `Card`, `Stat`, `Table`, `Tabs` (`?sekme=`), `Facts`, `Empty`, `Badge`. Etiketler `labels.ts` dosyalarında; ham kod/enum ekrana yazılmaz.
- Menü ve kabuk layout'tadır (`AppShell`, `eventNav`); sayfa kendi yetkisini yine kendisi denetler (`requireCan`).
- Panelin "Şimdi" ekranında `SceneStrip` sahnesi ve piksel rakam vardır; öteki panel sayfaları sade kalır.
- Kapalı düğmenin yanına nedeni yazılır. Arşivde açık kalacak işlem `inArchive` / `data-open` alır.
- Ekleme/düzenleme formu `Modal` içinde açılır. Geri alınamaz işlem `ConfirmButton` veya `useKeepForm({ confirmMessage, danger })` ile onaylanır. Başarı bildirimi toast, hata formun içinde kalır.
- `(panel)` altına `loading.tsx` ekleme: akış başlayınca 404 durum kodu 200'e döner.

## Zorunlu durumlar (PDF 25)
Her veri/form ekranı: yükleniyor (iskelet), boş durum (açıklama + eylem), hata (anlaşılır + yeniden dene), başarı, kritik işlemde onay penceresi. Form: etiket, alan altı hata mesajı, `aria-invalid`, ilk hatalı alana odak.

## Erişilebilirlik
Klavyeyle tam kullanım, görünür odak (`:focus-visible` hazır), kontrast ≥ 4.5:1 (üç palette de bak), `prefers-reduced-motion`'a saygı (CSS global kuralı + JS animasyonlarda kontrol), anlamlı `aria-label`, dekoratif SVG/canvas `aria-hidden`. Mobil öncelikli: yoklama/QR ve başvuru telefonda rahat olmalı.

## Animasyon kuralları
`motion` ile `whileInView` (bir kez), `useScroll/useSpring`; sürekli döngüler CSS (`transform`/`opacity`, GPU). rAF döngüleri ekran dışındayken durur ve temizlenir. Performans bütçesi: ana thread'i bloklama, canvas en fazla gerektiği kadar.

## Doğrulama
UI değiştirince build al, Playwright ile 1280 ve 390 px (vitrinde ayrıca paletlerle) genişlikte ekran görüntüsü kontrol et; konsolda hata olmamalı.
