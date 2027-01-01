# Tasarım v2 — "Uyanış" (karar kaydı; **uygulandı**, bkz. en alttaki "Uygulama")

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

## Prototip (tur 2) — oynanabilir hero + anlamlı parkur (2026-12-08)
Kullanıcı geri bildirimi: v1 "kutu kutu, özgün değil"; cam kırılınca açılan ekranda **gerçekten oynanabilen** koşan dinozor oyunu olsun, geçiş güzel olsun; oyun **tüm sayfa olmasın**; kaydırma dinozoru "sayfada çapraz giden" saçma haliyle değil anlamlı olsun; **game over yazsın, yeniden başlanabilsin**.
- **Devir:** cam kırılınca dev dinozor (aynı sprite, aynı konum) derinliğe koşup oyuncu boyutuna iner (`handoff()`); arkada hero sahnesi zaten çalışır. Kesme yok.
- **Hero oyunu (`G`):** yalnızca hero. Demo modu (kendi kendine kaçar) → Space/↑/dokun ile oyuncu devralır. Kaktüs grupları (küçük/büyük), hız artışı, skor + `HI` (localStorage `baun-hi`), çarpınca `GAME OVER` + "Space / dokun ile yeniden başla", ↓ hızlı iniş, sağ altta "Oyun: açık/duraklatıldı" düğmesi (WCAG 2.2.2). Hero görünmüyorsa / sekme gizliyse döngü durur; tuşlar yalnızca hero ≥%50 görünür ve odak form öğesinde değilken yakalanır; dokunmada kaydırma ile tıklama ayrılır; `prefers-reduced-motion`: demo yok, dinozor durur, kullanıcı başlatırsa oynar. Oyun dekoratif: sunucuya skor gitmez, liderlik tablosu yok (PDF dışı özellik eklenmedi).
- **Kaydırma dinozoru:** (1) üst çubuğun alt çizgisinde **okuma ilerlemesi** koşucusu; (2) **Süreç parkuru:** bölüm sticky; kaydırma = dinozorun parkurdaki konumu, 5 durakta bayrak yanar, duraklar arası kaktüsü zıplar, geri kaydırınca ters döner, alt metin aktif durağı anlatır. Duraklar DOM'da `<ol>` (ekran okuyucu/SEO); reduced-motion'da düz liste.
- **Kutudan çıkış:** hero tam sahne (sağda metin, solda dino+güneş), süreç = parkur, rakamlar = bantta büyük sayı + sayaç animasyonu, bölümler arası **piksel tepe silueti**; sert çerçeve+gölge yalnızca form/düğme/tablo gibi etkileşimli öğelerde.
- Dosyalar: `design-lab/intro.tpl.html` (tek dosya), `videos/tur2-magma-oyun.mp4`. Bilinen: ses test edilmedi; video kare kare üretildi; mobil düzen yalnızca 390px ekran görüntüsüyle bakıldı; Space tuşu hero görünürken sayfa kaydırmayı yakalar (düğmeyle bırakılabilir).

## Prototip (tur 3) — "Sis · Yağmur · Rüzgâr · Sonbahar" (2026-12-09)
Kullanıcı: çöl teması projeye ve Balıkesir'e uymuyor; yöreyi **sis, yağmur, rüzgâr, sonbahar** anlatır; **rüzgâr türbinleri kesinlikle** olsun; **piksel dilinden kaymayalım**; renk kartelası bu düşünceye uymalı; sis dağılması da denensin. (Kullanıcı Balıkesirli değil, orada okuyor.)
- **Paletler** (`parts/dino.js`, çöl/magma kalktı): `sis` (koyu çam yeşili + soluk ufuk, kehribar vurgu), `yagmur` (lacivert/çelik mavisi, sarı vurgu), `sonbahar` (kahve-pas, turuncu vurgu). Her biri hava parametreleri taşır: `rain`, `mist`, `leaves`, `trees` (çam/yuvarlak). Kontrast: çizgi/zemin 5,4–5,9:1 (tur 1'deki 3:1 altı sorun giderildi), metin ≥15:1, düğme ≥7:1.
- **Dünya (hepsi piksel):** Bayer-dither'lı sis katmanları (önceden çizilip kayar), çam silueti tepeler, dönen piksel rüzgâr türbinleri, piksel yağmur, sonbahar yaprakları, çam/yuvarlak ağaç engeller. Gradyan yerine nokta deseni.
- **Yıkım:** üçüncü varyant `?wall=mist` (varsayılan): sis dither bantları rüzgârla savrulur, eski sahne piksel karolara dağılıp uçar; `glass` ve `blocks` duruyor. Dev dinozor → oyuncu devri aynı.
- **Parkur = hava:** Başvuru sis → Seçim yapraklar/rüzgâr → Eğitim yağmur → Jam yağmur → Jüri açılış (kendi hava hikâyesi, palet seçiminden bağımsız); bölüm görünürken ~15 fps yeniden çizilir.
- Bilinen: ses (rüzgâr dahil) test edilmedi; videolar kare kare; ağır dither/sis düşük cihazda yük olabilir (statik sürüm planlı); tür/kaz engeli eklenmedi.


## Uygulama (2026-12-15) — kullanıcının nihai kararı: Yağmur paleti · cam ekran · yandan poster dino
- **Palet:** `yagmur` varsayılan (`<html data-palette="yagmur">`, `DEFAULT_THEME`, `event_themes.palette` DEFAULT + CHECK, migrasyon `0015_palette_yagmur`). `sis`, `sonbahar` etkinlik teması/seçici seçeneği; `poster` "Afiş (açık)", `night`, `retro` geriye uyum için durur. Hata/başarı: `--danger/--danger-bg/--ok/--ok-bg` token'ları (sabit `red-700` vb. kaldırıldı).
- **Yüzey dili:** `.px-card` düz (ince çizgi); sert kenar+gölge yalnızca etkileşimli öğelerde (`.px-btn`, hover kart, giriş alanları). Ana düğme = `bg-accent text-on-accent`.
- **Kod:** `src/lib/pixel/` (util, palette, draw, runner [saf motor], render, intro [cam sahnesi], env) · `components/landing/{HeroStage,PageIntro,Track,LandingNav,Ridge}`. Canvas paleti CSS token'larıyla `palette.test.ts` ile eşleştirilir.
- **Açılış:** her tam sayfa yüklemesinde (landing + etkinlik vitrini + arşiv); `sessionStorage.intro="1"` (testler) veya `prefers-reduced-motion` ise oynamaz; istemci gezinmesinde tekrar etmez. Esc/tıklama/"Atla". Sunucu tarafı `.intro-cover` örtüsü yanıp sönmeyi önler (8 sn CSS yedeği).
- **Hero oyunu:** yalnızca hero'da; boşluk/↑/dokun zıplar, ↓ hızlı iner, çarpınca GAME OVER + yeniden başlat; HI `localStorage`; duraklat düğmesi; tuşlar yalnızca hero ≥%50 görünürken ve form öğelerinde değilken.
- **Süreç parkuru:** 6 aşama `phases` verisinden; metin DOM'da (`<ol>`), tuval görsel; reduced-motion'da statik liste.
- **Yapılmadı (bilinçli):** ses (prototipte vardı; varsayılan kapalı olacaktı — canlıya taşınmadı), piksel-blok/sis yıkım varyantları, önden dino, video kare dizisi.

## Panel dili (2026-12-22) — kullanıcı kararı: "modern, standart yönetim paneli; saçma şeyler yok"
- Piksel/cam/dino dili yalnızca **vitrinde** (ana sayfa, etkinlik vitrini, arşiv, oyun sayfası) kalır. Panel, giriş/kayıt ve başvuru sayfaları `.ui` kapsamındaki sade dile geçti (`src/app/ui.css`; Yağmur renkleri korunur).
- Kabuk: solda role göre gruplu kalıcı menü (mobilde çekmece), üstte yol + bildirim, altta hesap. Uzun sayfalar sekmelere bölündü; ekleme formları pencerede.
- Ayrıntılı kurallar: `.claude/skills/dino-ui/SKILL.md` → "Panel dili".

## Yaz teması ve ortak dil (2027-01-01) — kullanıcı seçimi: aydınlıkta "B, gün doğumu"
Bu bölüm yukarıdaki palet ve panel kararlarının yerine geçer.
- **Koyu = yağmurlu sonbahar gecesi, aydınlık = yaz sabahı.** Gündüz katmanları arkadan öne: gök ve bulut, dağ, deniz ve ışıltısı, Cunda evleri ve değirmeni, tekneler, zeytinlik, kumsal ya da tarla, ayçiçekleri, toprak yol.
- **Renkler:** krem zemin, lacivert yazı, ayçiçeği sarısı dolgu, kiremit vurgu, deniz yeşili bağlantı. Sarı yazı krem üstünde okunmaz; dolgu (`--fill`) ile yazı (`--accent`) bu yüzden ayrı.
- **Balıkesir kıyısı (kullanıcı kararı, 2027-01-01):** aydınlıkta rüzgâr türbini yok. Yerine yazlık yerler: Cunda'nın taş evleri ve yel değirmeni, yelkenli ve balıkçı teknesi, şemsiyeli kumsal, zeytinlik. Yalnızca aydınlık görünümdedir.
- **İki görünüm iki ayrı yer (kullanıcı kararı, 2027-01-01):** aydınlık = yaz kıyısı, koyu = yağmurlu, rüzgârlı dağ ormanı: üç sıra çam, dönen rüzgâr gülleri, penceresi yanan ev, çit, kızaran ağaçlar, savrulan ve yola biriken yapraklar. Sonbahar ağacının payı `PixelScene.accent` ile ayarlanır: ana sayfada az, giriş ekranında ve panelde çok. Işık sağdaki aydan vurur. Engel gündüz ayçiçeği; gece ana sayfada yeşil çam, giriş ekranlarında ve panelde sonbahar ağacı (kullanıcı seçimi). Görünüm değişince yoldakiler de yerinde dönüşür. Organizatör panosunda takım gündüz tekne, gece rüzgâr gülüdür; yardım bekleyenin yelkeni iner, gülü durur (`.only-day` / `.only-night` açıklamayı da değiştirir). Yazının arkasına düşen güller sise gömülür.
- **Koyu görünümün dili (kullanıcı kararı, 2027-01-01):** temel, ilk açılış prototipidir (Yağmur paleti, yandan dino, cam ekran). Ufka batan çizgili ay, iki sıra çam, noktalı sis, yağmur, hafif ekran taraması; tuş ve pencerelerde çerçeve ve sert mavi gölge; piksel yazıda mavi gölge; sayfaların dibinde çam sırtı. Kurallar `app/night.css` içinde.
- **Kod:** `lib/pixel/{summer,coast}.ts` (gündüz), `autumn.ts` (gece), `{palette,scene}.ts`, `globals.css` `[data-mode="light"]`, `night.css`. Tuval ve CSS renkleri `palette.test.ts` ile eşit tutulur.
- **Dino:** açılışta oyunu kendi kendine oynar, boşluk ya da dokunma kontrolü verir, durağa basınca oraya gider; hareket azaltma açıksa durur.
- **Duraklar (kullanıcı bulgusu, 2027-01-01: "basmam gerektiğini daha yeni akıl edebildim"):** düz yazı değil, numaralı ve çerçeveli tuş; aralarında dolan bir yol, gerçek aşamada "şu an" etiketi, altta tek cümlelik açıklama. İlk basışa kadar sıradaki durak ara sıra kıpırdar. Basılabilen her şey tuş ya da altı çizili bağlantı gibi görünür.
- **Etkinlik teması:** sahne en yakın `data-palette` değerini kullanır; arşivlenen etkinlik kendi rengini korur.
- **Arşivlenmiş etkinlik (panel):** üstte bant; formlar `data-archived` ile gizlenir, açık kalanlar `data-open` alır. Asıl kilit sunucudadır.
