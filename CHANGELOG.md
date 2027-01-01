# Sürüm notları

## Yayınlanmadı
**Yeni**
- Aydınlık tema: gece sahnesinin yaz sabahı hâli.
- Aydınlıkta Balıkesir kıyısı: Cunda evleri, değirmen, yelkenliler, kumsal, zeytinlik. Organizatör ekranında her takım bir tekne.
- Koyuda ayrı bir manzara: kat kat çam ormanı, penceresi yanan ev, sonbahar ağaçları, rüzgâr gülleri, savrulan yapraklar, yağmur. Takımlar burada rüzgâr gülü.
- Koyu tema açılış sahnesinin diliyle yenilendi: ufka batan ay, çam sırtı, yağmur, çerçeveli tuşlar.
- Ana sayfadaki aşamalar numaralı, çerçeveli tuşlar oldu; basılabildikleri açıkça görünür.
- Ana sayfada oyun kendi kendine oynanır; boşluğa basınca kontrol ziyaretçiye geçer.
- "Siteyi gez" (`/gez`): yedi rolle parolasız örnek giriş ve 20 maddenin ekranları. Yalnızca `DEMO_LOGIN=1` iken.
- "Önceki Game Jam'ler" bölümü; arşiv listesi ve ayrıntısı yeniden tasarlandı.
- Otomatik seçim kaydetmeden önce sonucu gösterir.
- Panelde yükleniyor iskeleti, her bölümde "Tekrar dene"li hata ekranı, boş listelerde açıklama ve yönlendiren düğme.
- Uzun listeler sayfalara bölündü; uzun yazılar "Devamını oku" ile açılır.
- Form hataları alanın altında Türkçe yazar; bildirimler kapatılabilir.

**Düzeltmeler**
- Erişilebilirlik: dokunma alanları en az 44 piksel, geniş tablolar klavyeyle kayar, "afiş" paletinin yeşili okunur tona çekildi.
- Biten etkinliğin iki ayrı sayfası vardı; artık tek adresi arşiv sayfası.
- Örnek veride görevler, ikram planı, ekipman teslimi ve medya galerisi dolu.
- Teslim tarihi yazılmadıysa süre sonuç törenine kadar açık kalıyordu; artık yarışmayla biter.
- Kayıt ekledikten hemen sonra yazılan ikinci kayıt siliniyordu.
- Yöneticiye ait olmayan kişisel bölümler, puansız oyuna verilen birincilik, oturum yokken QR düğmesi, fotoğraf yokken süzgeç ve "0 halk oyu" kaldırıldı.
- Raporlardaki işlem kodları Türkçe yazılır.
- Örnek veri tutarlı: katılımcıların başvurusu var, bitmiş oyunun işleri bitti, arşivin jüri puanları ve sonucu görünür.
- Açık/koyu geçişinde yoldaki ayçiçekleri ve ağaçlar eski hâlinde kalıyordu; artık yerinde dönüşür.
- Safari'de yerel adreste oturum tutunmuyor, her tıklama girişe dönüyordu.
- Bildirimler ve Hesabım açılınca etkinlik menüsü kayboluyordu; sayfa adları menüdekinden farklıydı; süzgeçler bütün sayfayı yeniliyordu.
- Süresi dolan yaratıcı girdi formu hâlâ kaydedilebilir görünüyordu.
- Arşivlenmiş etkinlikte bazı kayıtlar değişebiliyordu; bütün yazma işlemleri kilitlendi, panel salt okunur.
- Girişsiz açılan QR yoklama bağlantısı girişten sonra kayboluyordu; yeni kayıt olan öğrenci başvuruya dönemiyordu.
- Başvuru formu bütün eksikleri alanının altında gösterir. Seçilmeyen sınıf "hazırlık" sayılıyordu.
- Hatalı girişte yazılan e-posta siliniyordu; hız sınırında bütün sayfa hata ekranına dönüyordu.
- Hakedişi olan oturum silinirken belirsiz hata çıkıyordu; kapalı düğmelerin nedeni yazmıyordu.

**Yayın**
- Site canlıda: https://bauntek-game-jam.vercel.app
- Vercel + Neon üzerinde çalışabilir: dosyalar veritabanında tutulabilir (`STORAGE_DRIVER=db`).
- `main` için otomatik yayın: önce kontrol, sonra yoklama, sorun çıkarsa geri dönüş.
- `/api/health` durum adresi.

## 1.0.0 — 2026-12-23
İlk tam sürüm (yerel).

**Süreç:** başvuru ve transkript, değerlendirme ve seçim, kabul/yedek, eğitim kampı, QR yoklama, eğitmen ücretleri, yaratıcı girdiler, takım oluşturma, game jam, HTML5 oyun teslimi ve yayını, jüri ve halk oylaması, duyuru, medya, sertifika, bütçe, arşiv, raporlar.

**Son turda eklenenler**
- Başvurana rol ataması, başvuruya özel sorular, yapılandırılabilir yaratıcı girdiler.
- Planlı duyuruların ve hatırlatmaların kendiliğinden çalışması, e-posta şablonları.
- Etkinlik konumu/iletişimi ve önceki etkinlikten kopyalama, program takvimi.
- Takım profili, oyun görselleri ve bilgileri, medya etiket/filtre/video.
- Belge şablonları, görev dağılımı, ekipman teslimi, ikram planı, PDF rapor.
- Açık/koyu görünüm, sayfalama, yükleme ilerlemesi.

**Düzeltmeler**
- Formdaki tarih ve saatler sunucu saatine göre okunuyordu (UTC sunucuda 3 saat kayma); artık Türkiye saati.
- Organizatör tüm kullanıcıların e-postalarını görebiliyordu.
- Yükleme gövdesi sınırsız okunuyordu; yazma işlemlerinde hız sınırı yoktu.
- Katılım belgesi kesinleşmemiş oyun taslağını da sayıyordu.
- PDF belgelerde Türkçe harfler bozuluyordu.
