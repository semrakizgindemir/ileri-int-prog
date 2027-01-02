# Geliştirme günlüğü

Kısa, tarihli kayıt: ne yapıldı, ne karar verildi, sırada ne var. Her çalışma oturumunun sonunda en üste yeni girdi eklenir. Ayrıntılı savunma anlatımı `DEFENSE.md`'de, kalıcı "unutma" listesi `KRITIK-NOTLAR.md`'de.

## 2027-01-02 — Aydınlık görünüm fark edilsin
- İstek (Semra): aydınlık görünüm güzel oldu, ziyaretçi onu açsın. Eski düğme yalnız bir simgeydi.
- Yapıldı: açık sayfaların barındaki düğme gidilecek görünümün adını yazar ("Yaza geç" / "Geceye geç"). Telefonda barda yer olmadığından ana sayfada barın altında durur, öbür sayfalarda simge kalır. Varsayılan görünüm değişmedi (koyu).
- Denendi: 1280, 375x812 ve 375x620 boyda iki görünüm; 237 birim ve bütünleşik, 38 uçtan uca test, tür ve stil denetimi, derleme.
- Ölçüldü (canlı): uyanıkken ana sayfa yanıtı çoğunlukla 0,5-0,8 sn, boş kaldıktan sonra 1,4 sn. Açılış canlandırması yazıları 3,8 sn gizler; buna dokunulmadı.

## 2027-01-01 — Safari ve telefon denemesi
- Denendi: canlı site Safari motorunda 1440 ve 390 genişlikte, 33 örnek girişle gezildi; bozuk sayfa ve yana taşma yok.
- Hata: filtre ve yorum kutularının yazısı 15 pikseldi, iPhone dokununca sayfayı yakınlaştırabiliyordu. Dokunmatik ekranda 16 piksel oldu; fareyle görünüm değişmedi.
- Denendi: 237 birim ve bütünleşik, 38 uçtan uca test, tür ve stil denetimi, derleme.
- Denenmedi: gerçek iPhone.

## 2027-01-01 — İlk gerçek yayın
- Yapıldı: https://bauntek-game-jam.vercel.app (Vercel + Neon, Frankfurt, ücretsiz plan). Örnek veri rastgele parolayla yüklendi, README'deki parola canlıda geçmez; giriş `/gez` üzerinden.
- Denendi: canlıda `/gez` girişleriyle 110 sayfa, hata yok; oyun ayrı adresten açılıyor; transkript yükleme ve başvuru baştan sona çalıştı (deneme kaydı silindi).
- Denenmedi: canlı adreste Safari ve telefon; e-posta (sağlayıcı yok, yeni kayıt etkinleşmez); GitHub üzerinden kendiliğinden yayın.
- Sırada: `main` dalı ve `VERCEL_TOKEN` ile otomatik yayın.

## 2027-01-01 — Ekran durumları, formlar, erişilebilirlik
- Yapıldı: Semra'nın UI/UX listesi uygulandı. Panelde geçiş uzarsa iskelet, açık sayfalarda üstte ince çizgi; her alanda "Tekrar dene"li hata ekranı; boş listelerde açıklama ve düğme; 25 kayıttan uzun listelerde sayfa numarası; uzun yazıda "Devamını oku". Form hatası alanın altında ve yazdıkça düzelir; silme ve iptal kendi onay penceremizde; bildirim kapatılabilir, üstünde beklenince durur.
- Neden `loading.tsx` değil: o dosya sayfayı parça parça gönderir, yetkisiz sayfa 404 yerine 200 döner. İskelet bu yüzden istemcide, tıklamadan 150 ms sonra çıkar (`components/ui/nav-pending.tsx`).
- Denendi: 97 birim, 140 bütünleşik, 38 uçtan uca test, tür ve stil denetimi, derleme. axe ile 49 adres, iki tema, 1440 ve 390 px: ihlal yok, 44 px altında ayrı düğme yok, yana taşma yok. Yavaşlatılmış ağ, bozuk veritabanı sorgusu, 230 gider ve 65 bildirim elle denendi.
- Hata (denemede bulundu): art arda ikinci menü tıklamasında iskelet çıkmıyordu. "Afiş" paletinin yeşili 4,48 kontrasttaydı, koyulaştırıldı.
- Eklenmedi: açık sayfalara iskelet, yeni menü türleri. Sahne ve onaylı tasarım değişmedi.
- Denenmedi: gerçek ekran okuyucu ve gerçek telefon.
- Sırada: commit ve push onayı, ilk gerçek yayın (3 Ocak).

## 2027-01-01 — Boş bölümler doldu, arşiv tek sayfa
- Yapıldı: örnek veriye 5 görev, 4 ikram, 2 ekipman teslimi, ikinci gider ve 6 galeri görseli eklendi. Görseller bu iş için çizilen piksel resimler; gerçek kişi ya da yer yok.
- Karar (Semra): biten etkinliğin tek sayfası `/arsiv/<ad>`; eski adres oraya yönlenir.
- Denendi: 91 birim, 140 bütünleşik, 38 uçtan uca test, tür ve stil denetimi, derleme; örnek veri iki kez üst üste yüklendi, kayıt çoğalmadı.
- Not: yeni örnek kayıtlar yalnızca sıfırdan kurulan veritabanında tam görünür; eski veritabanında envanter zaten varsa görev ve ikram eklenmez.
- Sırada: commit ve push onayı, ilk gerçek yayın (3 Ocak).

## 2027-01-01 — İçerik ve mantık incelemesi: roller, örnek veri, sayfalar
- Yapıldı: her sayfa her rolle açılıp metni okundu; soru "bu burada gerekli mi, doğru mu" idi. Bulgular ve durumları `docs/PLAN/09-site-incelemesi-2027-01-01.md`, "İkinci tur".
- En çok örnek veri kendisiyle çelişiyordu: başvurusu açık etkinliğin onaylı katılımcısı, bitmiş oyunun bitmemiş işleri, başvurusuz arşiv katılımcıları.
- Hata: teslim tarihi ayrıca yazılmadıysa etkinliğin bitişi sayılıyordu (sonuç töreninden sonra); artık yarışma aşamasının bitişi. Ekleme formu geç temizleniyor, hemen yazılan ikinci kaydı siliyordu.
- Karar: rol çıkarılmadı; sekiz rolün hepsi PDF'te isteniyor.
- Denendi: 91 birim, 140 bütünleşik, 38 uçtan uca test, tür ve stil denetimi, derleme.
- Sırada: push onayı, ilk gerçek yayın (3 Ocak).

## 2027-01-01 — Koyu tema yazdan ayrıldı: sonbahar sırtı
- Yapıldı: gece artık aynı kıyının karanlığı değil. `lib/pixel/autumn.ts`: çamlar, rüzgâr gülleri (fırtınada hızlanır), iki sıra sonbahar ağacı, savrulan ve yola biriken yapraklar. Açılış sahnesi de güllere döndü. Yaz kıyısı değişmedi.
- Denendi: 89 birim, 139 bütünleşik, 37 uçtan uca test, tür ve stil denetimi, derleme. Boşlukla devralma Safari motorunda.
- Karar (Semra): iki temanın akışı aynı olmamalı; koyu = sonbahar, yağmur, rüzgâr gülleri; yaz iyi. Aşağıdaki "türbin yok" kararı yalnızca aydınlık için geçerli.
- Ek (Semra): ana sayfanın koyu hâlinde engel yine yeşil çam, giriş ekranında sonbahar ağacı. Görünüm değişince yoldaki engeller de dönüşür (`RunnerGame.setTrees`); eskiden yalnızca yeni doğanlar değişiyordu.
- Ek (Semra: "karanlık temada arka planı geliştirmek lazım"): boş duran düz bantların yerine üç sıra orman, yamaç kenarında ay ışığı, ev, çit, ayın arkasından geçen yağmur bulutları. Ağaç kopyaları gölge rengi 16'lık basamağa yuvarlanarak saklanır; bir karenin çizim komutları koyuda ortalama 1,1 ms, aydınlıkta 0,8 ms sürer (Chrome, 1440 px).
- Karar (Semra): koyu ana sayfada çam ormanı, arada birkaç sonbahar ağacı.
- Ek (Semra): ana sayfanın altındaki aşamaların düğme olduğu anlaşılmıyordu; numaralı tuşlara, aralarında dolan yola ve kısa açıklamaya çevrildi. Organizatör sahnesindeki takım bağlantıları da altı çizili.
- Sırada: push onayı, ilk gerçek yayın (3 Ocak).

## 2027-01-01 — Safari girişi, Balıkesir kıyısı, koyu tema, akış düzeltmeleri
- Yapıldı: Safari `http://localhost` üstünde `Secure` çerezi saklamadığı için her menü tıklaması girişe atıyordu; yerelde çerez `session` adıyla ve `Secure` olmadan verilir (`modules/identity/cookie.ts`), canlıda değişmez. Türbinlerin yerine Cunda evleri ve değirmeni, yelkenli, balıkçı, kumsal ve zeytinlik geldi. Oyun açılışta kendi kendine oynanır, boşluk kontrolü verir. Koyu tema, ilk açılış prototipinin (Yağmur, yandan dino, cam ekran) diline döndü.
- Akış: Bildirimler ve Hesabım etkinliğin içinde açılır, menü kaybolmaz; "Etkinliklerim" geri bağlantısı; sayfa başlıkları menüdeki adla aynı; süzgeçler sayfayı yenilemez; süresi dolan yaratıcı girdi formu yerine gönderilen gösterilir; boş QR kodunda ne yapılacağı yazar.
- Denendi: 88 birim, 139 bütünleşik, 37 uçtan uca test, tür ve stil denetimi, derleme. Safari motoruyla (WebKit) yedi rolde sayfalar gezildi, düğmelere basıldı. (Düzeltme: o turda yalnızca çalışıp çalışmadığına bakıldı; içerik ve mantık yukarıdaki turda incelendi.)
- Ders: elle deneme yalnızca Chrome ile yapılmıştı, Safari'ye özgü hata bu yüzden kaçtı. Oturum ve çerez değişikliği iki tarayıcıda denenir.
- Karar (Semra): türbin yok; koyu temanın temeli ilk açılış prototipi.
- Sırada: commit ve push onayı, ilk gerçek yayın (3 Ocak).

## 2027-01-01 — Site incelemesi: 20 bulgu düzeltildi, yaz teması, "Siteyi gez"
- Yapıldı: bulgular ve durumları `docs/PLAN/09-site-incelemesi-2027-01-01.md`. Aydınlık tema yaz sabahı oldu (deniz, ayçiçeği, türbinler); dino açılışta kendiliğinden koşuyor; arşiv ve "Önceki Game Jam'ler" yenilendi; arşivlenmiş etkinlik sunucuda ve ekranda salt okunur; kayıt → başvuru yolu kopmuyor; hoca için parolasız `/gez`.
- Denendi: 85 birim, 139 bütünleşik, 34 uçtan uca test, tür ve stil denetimi, derleme. Sekiz rolle düğme taraması ve bütün pencere formları elle (ayrı kopya veritabanında).
- Denenemedi: telefon kamerasıyla QR okutma, gerçek Godot/Unity çıktısı, gerçek Vercel yayını.
- Karar: Game Jam III dereceleri bilinmediği için sıralama yazılmadı; yalnızca kaynağı olan bilgiler var (`src/lib/history.ts`).
- Ders: otomatik test ortamı kabuktaki `DEMO_LOGIN` değerinden etkileniyordu; `tests/integration/setup.ts` artık sıfırlıyor.
- Sırada: temaya son bakış, commit ve push onayı, ilk gerçek yayın (3 Ocak).

## 2026-12-31 — Vercel + Neon hazırlığı ve yayın hattı
- Yapıldı: dosya içeriği için `DatabaseStorage` + `0021_file_contents.sql`, `/api/health`, `vercel.json`, CI'a `deploy` işi ve `scripts/vercel-deploy.sh`; boşta kopan veritabanı bağlantısı artık süreci düşürmüyor; Vercel'de yükleme sınırı 4 MB.
- Denendi: 80 birim, 130 entegrasyon testi, derleme. Vercel düzeninde (`VERCEL=1`, yazılamayan klasör, boş veritabanı) 31 e2e testinin 30'u geçti; kalan test 12 MB yüklüyor, 4 MB sınırında reddedilmesi beklenen davranış. Yayın betiğinin dört yolu (başarılı, kurulamadı, yoklama kaldı, canlı cevap vermedi) sahte komutlarla denendi.
- Karar: Blob yerine veritabanı (ek hesap yok). Göçler eski kodu bozmamalı, çünkü geri dönüş veritabanını geri almaz.
- Sırada: hesaplar ve ilk gerçek yayın (`DEPLOY.md` §4). Son tarih 3 Ocak 2027.

## 2026-12-23 — Denetim turu: eksik maddeler tamamlandı
- Yapıldı: PDF 01, 02, 03, 06, 09, 10, 12, 14–21, 25, 27 eksikleri (ayrıntı `CHANGELOG.md`); tarih saat dilimi hatası; ER, yetki matrisi, API, dağıtım, test raporu belgeleri; yedek/geri yükleme ilk kez denendi.
- Doğrulama: typecheck, lint (0 hata), 209/209 birim/entegrasyon, 31/31 e2e, 24/24 kabul, build.
- Açık: PDF 27 canlı HTTPS uygulaması (karar "şimdilik yerelde"); `KRITIK-NOTLAR.md` "Denetim turu" maddeleri.

## 2026-12-22 — Prototip gerçek panele uygulandı
- Yapıldı: üst çubuk + altı duraklı parkur (menü), "Menü" çekmecesi, Ctrl K araması, organizatör Genel bakışında sıradaki işler + geri sayım + günlük başvuru ve sınıf grafikleri, başvurularda doğrulama süzgeçleri ve aday için sağ panel (kesen rota), giriş/kayıt/parola sayfalarında landing sahnesi. Bütün panel sayfaları ortak stil katmanından yeni görünüme geçti.
- Denetim: tüm rollerde ekran taraması temiz (500/404, konsol hatası, taşma, etiketsiz öğe yok); tsc, lint, 199 birim/entegrasyon, build, e2e (30 + 1 yeni sağ panel testi) geçti.
- Sonradan: piksel yazı Pixelify Sans → Jersey 10 (Pixelify'da B ve G karışıyor, "BAŞLAT" "GAŞLAT" gibi okunuyordu).
- E2E'nin açtığı "E2E Deneme Jam" etkinlikleri artık koşu başında ve sonunda taslağa alınıyor; ana sayfa ve arşivde görünmüyor.
- `npm run demo`: .env (yoksa) + Postgres/Mailpit + migrate + seed + dev. Temiz kopyada ve aynı veritabanında ikinci kez denendi (Docker adımı bulut ortamında denenemedi).
- Açık: prototipteki açık (afiş) tema düğmesi bilerek eklenmedi.

## 2026-12-22 — Panel prototipi landing diline taşındı (siteye uygulanmadı)
- İlk üç yön (sade çerçeve / süreç başlıkta / liste-ayrıntı) landing ile uyumsuz bulundu; git geçmişinde (`ff03274`).
- Yapıldı: `design-lab/panel.html` tek yön: vitrin → giriş → panel. Panelin menüsü landing'deki "6 durak" parkuru; dino etkinliğin bulunduğu aşamada durur, aşama ilerleyince yürür. Çizim `src/lib/pixel`'den, renkler `globals.css`'ten (yagmur, poster) derlenir. Üretim: `node design-lab/panel/build.mjs`.
- Bulgu: Pixelify Sans'ta B ve G neredeyse aynı ("Başvuru", "BAŞLAT"). Prototip panelinde bu yazı tipi yok (Press Start 2P + Space Grotesk); landing'de düzeltme kararı açık.
- Açık karar: bu yön gerçek panele uygulansın mı (giriş/kayıt/başvuru sayfaları dahil).

## 2026-12-22 — Panel baştan tasarlandı + oyun yayınında üç hata düzeltildi
- Yapıldı (arayüz): panel, giriş/kayıt ve başvuru sayfaları standart yönetim paneli diline geçti (`src/app/ui.css`, `components/panel/*`, `Modal`/`ConfirmButton`/toast). Kalıcı rol menüsü, yol çubuğu, sekmeler, pencerede formlar, tek tip tablo/rozet/boş durum. Ayarlar'a "Kontenjan ve kurallar" sekmesi. Denetim günlüğü Türkçe işlem adları + sayfalama. Vitrin (piksel tema) değişmedi.
- Düzeltildi: (1) yerelde oyunlar `localhost:3001`'den isteniyor ama orada sunucu yoktu → `GAME_ORIGIN=http://127.0.0.1:3000` (aynı sunucu, ayrı köken). (2) Oyun CSP'si satır içi betik/stil, WASM, modül ve `fetch`'i engelliyordu; motor çıktıları çalışmazdı → `game-headers.ts` (sandbox ve `connect-src 'self'` sınırı duruyor), `.pck`/`.data` kabul ediliyor. (3) Next proxy gövdeyi 10 MB'ta kesiyordu, büyük oyun zip'i bozuk ulaşıyordu → yükleme ucu proxy matcher dışında. (4) Son başvurusu geçmiş etkinlik "Başvuruya açık" listesindeydi.
- Testler: 194 birim/entegrasyon, 30 e2e (üretim derlemesi) geçiyor; e2e pencere/onay akışlarına uyarlandı, oyunun gerçekten çizdiği ve 12 MB yüklemenin bozulmadığı sınanıyor.
- Açık: gerçek bir Godot/Unity çıktısıyla denenmedi (CSP davranışı küçük bir sayfayla ölçüldü); Unity'nin `.gz/.br` sıkıştırmalı çıktısı desteklenmez. Barındırma kararı ve Blob/R2.

## 2026-12-15 — UI v2 tüm siteye uygulandı (Yağmur · cam ekran · yandan dino)
- Yapıldı: palet sistemi (yağmur varsayılan; sis/sonbahar/afiş/gece/retro), `danger/ok` token'ları, düz kartlar, migrasyon `0015_palette_yagmur` (CHECK + DEFAULT); landing yeniden yazıldı — cam çatlama/kırılma açılışı, hero'da gerçekten oynanabilir koşu (saf motor `runner.ts`, 7 birim test), süreç parkuru, üst çubukta kaydırma koşucusu, çam tepesi ayraçları; `PageIntro` etkinlik vitrini/arşivde; favicon (`icon.svg`); layout init script'i `next/script` ile (React `<script>` uyarısı bitti).
- Denetim: 3 etkinlik × 21 panel sayfası × 6 rol taraması — 500/konsol hatası yok, yetkisiz sayfalar 404; 33 sayfanın ekran görüntüsü yağmur paletinde tutarlı.
- Testler: 190 birim/entegrasyon, 24 + 5 yeni (`landing.spec.ts`) e2e (üretim modunda) geçiyor; `auth.spec.ts` rol izolasyonu testine dev-mod zaman aşımı payı eklendi.
- Açık: ses ve diğer yıkım varyantları canlıya taşınmadı; barındırma kararı (Vercel/VPS) ve Blob/R2 `FileStorage`; PDF tarama sınırı.
- Sırada: barındırma kararı → canlıya alma; savunma provası (`DEFENSE.md`).

## 2026-12-09 — Faz 9.1 Güvenlik Sertleştirme & Faz 9.2 Performans / Yük / Erişilebilirlik Testleri
- Yapıldı (Güvenlik sertleştirme): `src/proxy.ts` + `src/app/layout.tsx` ile her istekte taze kriptografik nonce üreten sıkı CSP (`script-src 'self' 'nonce-...' 'strict-dynamic'`, `/g/*` ve `/api/*` sandbox CSP'leri korunur); `src/lib/log.ts` PII beyaz listeli yapılandırılmış logger + ESLint `no-console` kuralı; `/api/cron/cleanup` genişletmesi (`cleanupExpiredAuthRecords` + `application.retention_days` saklama politikasına göre `purgeExpiredTranscripts`); arşivlenmiş etkinliklerde tüm yazma servislerini engelleyen `assertNotArchived` kilidi.
- Yapıldı (Yetki matrisi & IDOR): `tests/integration/authz-matrix.test.ts` (34 eylem × 6 rol + çapraz etkinlik IDOR taraması + arşiv yazma kilidi + bakım cron kanıtı).
- Yapıldı (Performans & yük — `docs/PERF.md`): `getSettingsSnapshot` (10→1 sorgu), `listApplicationsForReview` (8.000 bind param→3 param, **879 ms → 76,2 ms**, 11,5× hızlanma) ve `autoAssignSelection` toplu karar yazımı (~4.020→7 sorgu, **333,5 ms**). `npm run test:perf` ile 2.000 başvuru / 400 katılımcı / 100 oyun ölçek testi, `EXPLAIN (ANALYZE, BUFFERS)` ve 100 paralel kabul (kontenjan=15) + 200 paralel halk oyu (100 kullanıcı) stres testleri doğrulandı.
- Yapıldı (Erişilebilirlik & E2E): `tests/e2e/hardening-a11y.spec.ts` — taze nonce + inline script engeli doğrulaması, 390×844 mobil taşma (`InfoBand.tsx` + `globals.css` düzeltmesi) / WCAG / klavye / reduced-motion denetimi ve uçtan uca kamp/QR/jüri/sertifika PDF/arşiv akışı.
- Doğrulandı: 24/24 kabul testi, `typecheck`, `lint` (`no-console` aktif, 0 hata/uyarı), 180/180 birim/entegrasyon testi, 2/2 performans/yük testi (`npm run test:perf`), `next build` (52/52 dinamik nonce'lu rota) ve 24/24 Playwright E2E testi.

## 2026-12-08 — Kapsamlı UX Akışları ve Operasyonel Özellikler (P0 + P1 + P2)
- Yapıldı (P0 — Yayın öncesi HTML5 önizleme & gerçek QR): Kısa ömürlü HMAC-SHA256 önizleme jetonu (`/g/p/[token]/[versionId]/[...path]`, izole `GAME_ORIGIN` + sandbox CSP) ile organizatör, atanan jüri ve takım üyeleri oyunu yayınlamadan önce tarayıcıda test edebilir; sıfır bağımlılıklı saf TS ISO/IEC 18004 `<QrCode>` SVG bileşeni ile `/yoklama`'da taranabilir QR kod + geri sayım + tam ekran projeksiyon + `?qr=` otomatik doldurma + katılımcı×oturum matrisi + değişiklik geçmişi + devamsızlık risk uyarısı (`notifyLowAttendanceParticipants`).
- Yapıldı (P0 — Başvuru, seçim & vitrin köprüleri): Başvuru geri çekme düğmesi (`/etkinlik/[slug]/basvuru`), seçim ön-kontrol ve sınıf dağılımı özeti + fakülte/sınıf/öğrenci durumu filtreleri + GitHub metrik etiket düzeltmesi + Önceki/Sonraki aday gezintisi, ana sayfa oturum duyarlı `Panel →` köprüsü, etkinlik vitrininde yayınlanan oyunlar + canlı medya duvarı + sonuçlar bağlantısı, bildirimlerde tıklanabilir `link`.
- Yapıldı (P1 — Sistem yönetimi & raporlar): `/panel/yonetim/denetim` (filtreli denetim günlüğü), `/panel/yonetim/eposta` (e-posta kuyruğu monitörü + şimdi gönder + yeniden dene), `/panel/yonetim/kullanicilar` (arama, rol rozetleri, aktivasyon yeniden gönder), `/uyeler` datalist otomatik tamamlama; `/ozet` (CSV indirme `/api/events/[slug]/reports/export`, fakülte dağılımı, yıllar arası karşılaştırma, etkinlik denetim önizlemesi).
- Yapıldı (P1 — Jüri, Jam, Takımlar, Eğitim, Sertifika, Bütçe, Medya): `/juri` ilerleme matrisi, onaylanmamış atama kaldırma, sonuçlar açıklanınca takıma anonim jüri geri bildirimi; `/jam` tüm takım ilerleme özeti, görev üye atama/silme, destek talebi kapatma; `/takimlar` taslak üye önizleme ve değişiklik geçmişi; `/egitim` oturum düzenleme, eğitmen çıkarma, materyal silme; `/sertifikalar` toplu sertifika düzenleme + QR kod SVG; `/butce` sponsor durumu & envanter güncelleme; `/duyurular` zamanı gelmişleri şimdi gönder; `/medya` moderatör rapor detayları.
- Yapıldı (P2 — Güvenli etkileşim): `useKeepForm` genel `resetOnOk` ve `confirmMessage` desteğiyle tüm geri alınamaz işlemlere onay diyalogu ve ekleme formlarına başarıda sıfırlama eklendi.
- Doğrulandı: 24/24 kabul testi, `typecheck`, `lint` (0 hata/uyarı), 170/170 birim/entegrasyon testi, `next build`, 2× idempotent `db:seed` ve 21/21 Playwright E2E testi.

## 2026-12-08 — Rol İzolasyonlu Çalışma Alanları, Eksik UI/Formlar ve 3 Etkinlikli Demo Seed
- Yapıldı (Rol ayrımı & kabuk): `authorization.ts` modül erişim yetkileriyle sıkılaştırıldı (`training.access`, `attendance.access`, `team.access`, `jam.access`, `submission.access`, `certificate.access`, `media.access`). Her rol (`/panel` + `EventShell` sol menüsü) yalnızca kendi iş akışına ait çalışma alanını görür; ilgisiz etkinlik sayfaları sunucuda 404 döner (jüri, eğitmen, katılımcı, aday, organizatör, sistem yöneticisi ayrımı).
- Yapıldı (Etkileşimli formlar — 0 salt-okunur iskelet): `/egitim` (materyal, S&C yanıt, eğitmen atama/silme), `/ucretler` (ham UUID yerine üye seçicili tarife & hakediş), `/takimlar` (üye taşıma/çıkarma, takım adı, takımın yaratıcı girdileri), `/jam` (tema, süre/uzatma, görev panosu, devlog, GitHub, destek talepleri), `/oyun` (oyun bilgisi, HTML5 ZIP yükleyici, kesinleştirme, yayın onayı/reddi), `/juri` (toplam=100 canlı kriter editörü, kilit, atama, ödül/kazanan, sonuç & halk oylaması takvimi, jüri puanlama kartları) + `/oyun/[slug]` ve `/etkinlik/[slug]/sonuclar` halk oylaması.
- Yapıldı (Faz 7 sayfaları & arşiv): `/panel/bildirimler`, `/duyurular`, `/sertifikalar`, `/medya`, `/butce` (TL→kuruş) ve `/ayarlar` kalıcı arşivleme düğmesi.
- Yapıldı (Sentetik demo seed): `db/seed/seed.ts` 3 etkinlikli (açık başvuru `game-jam-2027`, aktif kamp+jam `game-jam-kamp-2026`, arşivli `game-jam-2026`), oynanabilir CSP-uyumlu HTML5 mini oyunlar, 12 demo hesap, sertifika/bütçe/eğitim/takım/jüri verileriyle %100 idempotent hale getirildi.
- Doğrulandı: 24/24 kabul testi, `typecheck`, `lint`, 165/165 birim/entegrasyon testi, `next build`, 21/21 Playwright E2E testi (rol izolasyonu dahil).

## 2026-12-08 — Faz 7, Faz 8 ve Faz 9 çekirdek sertleştirme — **24/24 kabul testi ✅**
- Yapıldı (Faz 7, `0014_faz7_8.sql`): planlı rol-bazlı duyuru ve tekil bildirim dağıtımı; 128-bit QR doğrulamalı PDF 1.4 sertifika + anlık iptal (`/sertifika/[kod]`, `/api/certificates/[id]/pdf`); albüm/beğeni/yorum/moderasyon/canlı duvar (`media`); kuruş bazlı sponsor/bütçe/void gider/envanter + `payroll` entegreli maliyet raporu (`budget`).
- Yapıldı (Faz 8): tema sürümü sabitlenen kalıcı arşiv (`/arsiv`, `/arsiv/[slug]`, kişisel verisiz); etkinlik hunisi + SVG grafik + yıllar arası karşılaştırma + CSV rapor (`/panel/etkinlik/[slug]/ozet`).
- Yapıldı (Faz 9 çekirdek): `scripts/check-acceptance.ts` (24/24 doğrulayıcı), `docs/SECURITY.md` (STRIDE + OWASP ASVS), `scripts/backup.sh` ve `scripts/restore.sh`.
- Sırada: UI giydirmesi (`dino-ui`), 3 örnek etkinlik sentetik seed'i, nonce'lu CSP ve canlı dağıtım.

## 2026-12-08 — Faz 6 (`judging`) — Faz 6 bitti
- Yapıldı (`0012_faz6_judging.sql`, `0013_judging_guards.sql`): dinamik jüri kriterleri (toplam=100 + kilit DB tetikleyicisi), çıkar çatışması engelli jüri atama, taslak→onay puanlama + onaylı puan DB tetikleyicisi, deterministik tie-break sıralama, çoklu ödül, planlı sonuç açıklama kapısı, sayaçsız `UNIQUE + COUNT` eş zamanlı halk favorisi oylaması.
- Testler: 159 birim/entegrasyon testi geçiyor; kabul 14, 15, 24 ✅ (**22/24** kabul testi geçti!).
- Sırada: Faz 7 (duyurular/bildirimler, QR doğrulamalı sertifika + iptal [kabul 22], medya + moderasyon, bütçe) → Faz 8 (arşiv [kabul 20], raporlar) → Faz 9 (sertleştirme).

## 2026-12-08 — Faz 5 (`teams`, `jam`, `submissions`) + Faz 3–4 plan uyumu — Faz 5 bitti
- Yapıldı (Plan uyumu): sınıf-adil seçim algoritması (`α=0.5`, 500 senaryo özellik testi), yıldızsız GitHub skoru, uzatmalı öğrenci kuralı, aynı sınıf öncelikli yedek yükseltme, 3 PostgreSQL DB tetikleyicisi (`0010_plan_guards.sql`: onaylı hakediş + düzeltme append-only + kabul kontenjan tetikleyicisi), ortak `cron-auth`, `state-machine`, `csv`.
- Yapıldı (Faz 5, `0011_faz5_jam.sql`): tohumlu dengeli takım algoritması (500 özellik testi), ayrılan üye anlık yetki düşümü, takım içi yaratıcı girdi görünürlüğü; zamanlı tema açılış kapısı, süre uzatma, görev/devlog/destek; güvenli ZIP doğrulayıcı (zip bombası + yol geçişi + uzantı beyaz listesi), sürümlü HTML5 teslim + kesinleştirme, `src/proxy.ts` ayrı `GAME_ORIGIN` izolasyonu + `/g/[versionId]/[...path]` sandbox CSP (`allow-same-origin` yok) + `/oyun/[slug]`.
- Testler: 156 birim/entegrasyon testi geçiyor; kabul 10, 11, 12, 13, 23 ✅ (**19/24** kabul testi geçti!).
- Sırada: Faz 6 (`judging`: jüri kriter/ağırlık kilidi, onaylı puan tetikleyicisi, tie-break, ödüller, eş zamanlı halk oyu — kabul 14, 15, 24).

## 2026-12-08 — Faz 4 (`training`, `attendance`, `payroll`, `creative`) — Faz 4 bitti
- Yapıldı: `0009_faz4_camp.sql` (11 yeni tablo). Eğitim takvimi + çoklu eğitmen + materyal + S&C + değerlendirme; HMAC-SHA256 imzalı kısa ömürlü QR yoklama + manuel yoklama geçmişi + devam oranı; eğitmen tarife/hakediş + onay kilidi + append-only `payroll_adjustments` + denetim + kişi bazlı gizlilik; yapılandırılabilir yaratıcı girdiler (takım kurulana dek gizli).
- Testler: 142 birim/entegrasyon testi geçiyor; kabul 08, 09, 16, 17, 18 ✅ (toplam 14/24 kabul testi geçti).
- Sırada: Faz 5 — Takım oluşturma (`teams`), Game Jam süreci (`jam`), oyun teslim & izole HTML5 yayın (`submissions`) — kabul 10–13, 23.

## 2026-12-08 — Faz 3 / dilim 3.2b, 3.3, 3.4 — Faz 3 bitti
- Yapıldı (3.2b): dinamik zorunlu başvuru alanları (`application.require_*`), fakülte/bölüm yönetim paneli (`/panel/yonetim/fakulteler`, `catalog.manage`), yetim transkript temizliği + `/api/cron/cleanup`.
- Yapıldı (3.3 `selection`): `selection_criteria`, `application_evaluations` (bağımsız organizatör puanları + özel notlar), `github_snapshots` (zaman aşımı + yeniden deneme + kesintide hata kaydı), `selection_decisions` (gerekçeli manuel seçim DB CHECK), 2.–3. sınıf ve önceki ret önceliği, otomatik asil/yedek atama, CSV formül-enjeksiyon korumalı dışa aktarma, inceleme ekranları (`/panel/etkinlik/[slug]/basvurular`).
- Yapıldı (3.4 `admissions`): `admission_offers`, kategori bazlı `pg_advisory_xact_lock` ile eş zamanlı kontenjan kilidi, aynı transaction'da `email_outbox` daveti, aday onay/ret (`/etkinlik/[slug]/basvuru`), onayda otomatik `participant` rolü, süre dolumu ve yedek aday daveti (`/panel/etkinlik/[slug]/kabul`).
- Testler: 136 birim/entegrasyon testi geçiyor; kabul 01, 02, 03, 04, 05, 06, 07, 19, 21 ✅ (toplam 9/24 kabul testi geçti).
- Sırada: Faz 4 — Eğitim kampı, yoklama (QR), eğitmen ücretleri/hakediş, yaratıcı girdiler (kabul 08, 09, 16, 17, 18).

## 2026-12-08 — Faz 3 / dilim 1 (dosya altyapısı)
- Yapıldı: `files` modülü — depolama arayüzü (yerel disk), magic-byte + etkin içerik + ad denetimi, kota (danışma kilidi), yetkili indirme ucu, denetim, `application.review` yetkisi. 93 birim/entegrasyon test.
- Karar: depolama arayüzü arkasında; Blob/R2 canlıya geçerken takılır. Yükleme ucu `applications` modülünde olacak (etkinlik/başvuru penceresi bilgisi orada).
- Sırada: dilim 3.2 — başvuru (kayıt/e-posta doğrulama, form, mükerrer engeli, transkript ucu).

## 2026-12-08 — Faz 2 / dilim 2 (aşamalar, vitrin, tema geçmişi) — Faz 2 bitti
- Yapıldı: `event_stages`, `event_showcase_items`, `event_theme_versions` (append-only), arka plan alanı, ayar sayfaları sekmeli, herkese açık sayfada takvim/sponsor/eğitmen/organizatör/SSS. 74 birim/entegrasyon + 17 e2e test.
- PDF'in tam metni okundu (`docs/Game_Jam_Donem_Projesi.pdf`); PDF 02 eksikleri kapandı. Transkript/GitHub notları KRITIK-NOTLAR'da PDF ifadesiyle.
- Sırada: Faz 3 (başvuru, seçim, kabul) — en riskli faz. Önce dilimlere bölünüp tasarım onayı alınacak (dosya yükleme güvenliği, mükerrer başvuru, eşzamanlı kabul).

## 2026-12-08 — Faz 3 / dilim 2 (kayıt + başvuru)
- Yapıldı: BAÜN e-posta alan adıyla kayıt (etkinleştirme e-postası, hesap var/yok aynı yanıt), `applications` modülü (şema+CHECK+kısmi UNIQUE, servis, `/etkinlik/[slug]/basvuru`, transkript yükleme ucu `/api/events/[slug]/transcript`), başvuru penceresi sunucu saatiyle, süre içinde güncelleme, outbox e-postası aynı transaction'da. 122 birim/entegrasyon + 20 e2e test; kabul 01, 06, 19 ✅.
- Ders: e2e'nin açtığı etkinlikler ana sayfadaki "güncel etkinlik"i bozdu; denetim günlüğü değişmez olduğundan silinemez → `globalSetup` arşive alıyor.
- Sırada: dilim 3.2b (dinamik alan ayarı, fakülte/bölüm yönetimi, yetim dosya temizliği) → 3.3 değerlendirme (GitHub/portfolyo skorlaması dahil) → 3.4 kabul.

## 2026-12-08 — DevOps: yerel testler ve CI
- Yapıldı: testler `.env`'i okuyor ve test veritabanını kendisi oluşturuyor; `db:seed` `.env` olmadan çalışıyor; CI'a üretim derlemesinde e2e, migrasyon uyum kontrolü ve üretim bağımlılığı taraması eklendi; `.nvmrc`.
- Düzeltildi: üretimde çıkışta `__Host-session` çerezi tarayıcıda kalıyordu (`delete()` Secure eklemiyor).
- Açık: geliştirme bağımlılıklarındaki `npm audit` uyarıları (Vitest büyük sürüm yükseltmesi ister); barındırma kararı olmadan deploy adımı yok.

## 2026-12-08 — Faz 2 / dilim 1 (etkinlik, tema, ayarlar)
- Yapıldı: `events` genişletildi (tarihler, kurallar, DB CHECK'leri), `event_settings` + katalog, `event_themes`, yönetim sayfaları (`/panel/yonetim/etkinlikler`, `/panel/etkinlik/[slug]/ayarlar`), herkese açık `/etkinlik/[slug]`, ana sayfa DB'den. 66 birim/entegrasyon + 15 e2e test.
- Karar/ders: React 19 `<form action>` hata sonrası formu sıfırlıyor → `useKeepForm` ile `onSubmit` gönderimi. Palet seçicileri `:root[...]` değil `[data-palette]` olmalı (alt ağaç teması için). Yerel e2e koşularında hız sınırı sayaçları birikiyor → e2e `globalSetup` sıfırlıyor.
- Sırada: dilim 2 — aşamalar, sponsor, eğitmen, SSS (vitrin içeriği); sonra Faz 3 (PDF'i yeniden ekle: transkript PDF okuma + GitHub skorlama, bkz. KRITIK-NOTLAR).

## 2026-12-08 — Faz 1 bitti
- Yapıldı: kimlik/oturum, aktivasyon ve parola sıfırlama, e-posta kuyruğu (outbox + cron), hesap sayfası, kullanıcı yönetimi, etkinlik üyeleri/roller, denetim kaydı. 56 birim/entegrasyon + 11 e2e test; kabul 05 ve 07 ✅.
- Kararlar: kendi ince oturum katmanı (Auth.js değil); öğrenci doğrulama = BAÜN e-postası + transkript; jeton ham haliyle DB'de tutulmaz; yetkisiz erişim 404.
- Ders: sunucu sayfası istemci dosyasındaki fonksiyonu çağıramaz → ortak yardımcılar `roles.ts` gibi düz dosyada.
- Sırada: Faz 2 (etkinlik, tema, ayarlar). Önce `KRITIK-NOTLAR.md`'yi oku.

## 2026-12-07/08 — Faz 0 (iskelet)
- Next.js 16 + Drizzle/Postgres iskeleti, "Dino Run" tasarımı, skill'ler, CLAUDE.md, CI, dokümanlar.
