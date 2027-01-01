# Site incelemesi ve düzeltme planı (1 Ocak 2027)

Kapsam: bütün sayfalar yedi rolle (ziyaretçi, aday, katılımcı, jüri, eğitmen, organizatör, yönetici) ayrı bir kopya veritabanında gezildi, görünen düğmelere tek tek basıldı; sıfırdan kayıt ve başvuru baştan sona yapıldı. Kod henüz değişmedi.

**Denenmeyen:** pencerede açılan formların dolu gönderilmesi (bunları 31 tarayıcı testi kapsıyor, son düzeltmelerden sonra yeniden çalıştırılmadı), kamerayla QR okutma, parola sıfırlama bağlantısı, yardımcı eğitmen ekranları, gerçek Godot/Unity çıktısı.

> **Durum (1 Ocak 2027):** 20 bulgunun hepsi yapıldı ve denendi. Ek olarak bulunup düzeltilenler: QR bağlantısının girişte kaybolması, hakedişli oturum silme hatası, yanlış parolada e-postanın silinmesi. Denenemeyen: kamerayla QR, gerçek Godot/Unity çıktısı, gerçek yayın.

## Sorulara cevap
- **Hesapsız başvuru yok.** "Başvur" girişe götürür, öğrenci okul adresiyle kayıt olur, e-postadaki bağlantıyla parolasını belirler, sonra formu doldurur. gmail adresi reddedildi.
- **Giriş kapısı tek, panel role göre değişir.** Roller etkinliğe bağlıdır: aynı kişi birinde organizatör, diğerinde katılımcı olabilir (PDF 01). Ekranda bunu anlatan bir şey yok; sorun bu.

## Bulgular

### Önce düzeltilecekler
| No | Bulgu | Çözüm |
|---|---|---|
| 1 | "Asil ve yedekleri belirle" onay sormuyor. Denemede tek tıkla iki adayı reddetti | Önce sonucu göster ("0 asil, 2 ret"), sonra onay iste |
| 2 | Arşivlenmiş etkinlik tam kilitli değil: seçim sıralaması, aşama tarihleri, sonuç/oylama takvimi kaydedildi (PDF 18). Kod okununca benzer korumasız başka işlemler de görüldü (kriter, vitrin, ödül, bütçe kalemleri, materyal) | Kilidi hepsine ekle, her biri için test yaz. Ödeme, belge iptali ve medya şikâyeti arşivden sonra da açık kalır |
| 3 | Arşivlenmiş etkinlikte düğmeler açık duruyor, basınca "değişiklik yapılamaz" diyor | Arşivde düğmeleri gizle, üstte "Arşivde, yalnızca okunur" yaz |
| 4 | Art arda hızlı işlemde sayfanın tamamı "Bir şeyler ters gitti" ekranına dönüyor | Formun içinde "2 saniye sonra tekrar dene" yaz, sayfa yerinde kalsın |
| 5 | Aydınlık modda giriş ve kayıt sayfasının üst barı görünmüyor (koyu üstüne koyu) | Yeni aydınlık temayla çözülür |

### Görünüm
| No | Bulgu | Çözüm |
|---|---|---|
| 6 | Aydınlık modda sahne gece, altı bembeyaz; geçiş sert, kahverengi düğmeler markaya ait değil | Sahnenin gündüz hâli. Örnek: `docs/prototypes/aydinlik-tema-ve-gecmis.html` |
| 7 | Arşiv ayrıntısı gri ve boş; koyu modda da beyaz açılıyor. Nedeni eski "retro" tema | Etkinliğin kendi teması korunur ama sitenin diline girer: üstte o yılın sahnesi, altında kürsü, oyunlar, takvim, jüri, sponsor (PDF 18) |
| 8 | Ana sayfada dino duruyor; eskiden kendiliğinden koşuyordu | Açılışta kendi kendine koşar ve ağaçların üstünden atlar; durağa basılınca oraya gider. Hareket azaltma açıksa durur |
| 9 | Geçmiş etkinlikler tek satır, yıllar yanlış: sitede "I 2026", "II 2027" yazıyor | Gerçek sıra: I 2024, II 2025, III 2026. Açık başvuru Game Jam IV 2027 olur |

### Akış
| No | Bulgu | Çözüm |
|---|---|---|
| 10 | Başvuruya basan yeni öğrenci kayıt olduktan sonra başvuruya değil panele düşüyor | Nereye gideceği kayıt ve e-posta bağlantısı boyunca taşınır |
| 11 | Kayıttan sonra form aynen duruyor, olan biten küçük bir yazıda | Yerine "E-postana bak" ekranı |
| 12 | Giriş sayfası "panele devam et" diyor; başvurmaya gelen öğrenci ne yapacağını anlamıyor | Başvurudan gelene "Başvurmak için önce hesap aç" ve üç adım gösterilir |
| 13 | Boş başvuru formu tek hata gösteriyor, hangi alan olduğu işaretli değil | Bütün hatalar alanının altında, ilk hatalı alana gidilir |
| 14 | Kendi oyununa ve arşivdeki oyuna oy düğmesi çıkıyor, basınca reddediyor | Düğme yerine nedeni yazar |
| 15 | Bazı düğmeler kapalı ama nedeni yazmıyor (QR üret, davet gönder, uyar) | Yanına kısa neden: "Önce oturum ekle" |

### Örnek veri
| No | Bulgu | Çözüm |
|---|---|---|
| 16 | Kampta 11 katılımcı, 5 takım var ama başvuru 0, kabul 0; rapor tutarsız görünüyor | Katılımcıların başvurusu ve kabulü de örnek veriye eklenir |
| 17 | Bahar kampının teslimine 151 gün var; Ocak 2026'da başlamış | Gerçekçi takvim: teslim Ocak 2027 ortası |
| 18 | 2027 etkinliğinde takvim, sponsor, SSS, eğitmen boş | Örnek içerik doldurulur |

### Hocanın gezmesi
| No | Bulgu | Çözüm |
|---|---|---|
| 19 | Hoca hesapları ancak README'den bulabilir | Giriş sayfasına "Siteyi gez": altı rol, tek tıkla giriş, her birinde "ne görürsün" ve "şunu dene". Yalnızca gösterim ayarı açıkken çalışır |
| 20 | Şartnamedeki madde hangi sayfada belli değil | "Ne nerede" sayfası: PDF 01–20, her madde için ekran bağlantısı |

## Game Jam geçmişi: kaynaklı bilgi
| | Ne biliyoruz | Kaynak |
|---|---|---|
| I, 2024 | 24 öğrenci, 8 takım. 1. Trinova, 2. Se7en, 3. Taxi Drivers | bauntek.com.tr/bauntek/haber/347 |
| II, 2025 | 2 yazılımcı + 1 tasarımcı takımlar. 1. GirlBoost, 2. Souls Fedaileri, 3. Düşbaz Game | balikesir.edu.tr, 17 Aralık 2025 haberi |
| III, 2026 | 16 yazılımcı, 8 tasarımcı. Demo Day 23 Aralık 2026 | bauntek.com.tr haberleri |

- **Eksik:** Game Jam III'ün dereceye giren takımları. Yayımlanmış sonuç bulunamadı, Semra'dan gelecek.
- Öğrenci adları siteye yazılmaz (PDF 18 ve 24); yalnızca takım adları. Gerçek oyunlar elimizde olmadığı için bu yıllarda "Oyna" düğmesi çıkmaz.
- Oynanabilir arşiv örneği sentetiktir ve gerçek yıllarla karıştırılmaz; adı "Örnek Jam" olur.

## Uygulama sırası
1. **Güvenlik ve hatalar:** 1, 2, 3, 4, 14, 15 (önce test)
2. **Aydınlık tema ve dino:** 5, 6, 8
3. **Giriş, kayıt, başvuru:** 10, 11, 12, 13
4. **Arşiv, geçmiş yıllar, örnek veri:** 7, 9, 16, 17, 18
5. **Hocanın turu:** 19, 20
6. **Kapanış:** bütün testler, aynı düğme taraması, koyu/açık/telefon görüntüleri, belgeler

Veritabanı şeması değişmez. Yerel örnek verinin yenilenmesi, commit, push ve yayın ayrıca sorulur.

## İkinci tur: gereksiz ve çelişen içerik (1 Ocak 2027)
Soru: her rolün her sayfasında bu bilgi gerekli mi, doğru mu, başka bir sayfayla çelişiyor mu?

**Roller:** sekizi de PDF'te var, çıkarılmadı. Yardımcı eğitmenin yetkisi eğitmenle aynı, ücreti ayrı (PDF 07).

| Bulgu | Durum |
|---|---|
| Kaan, başvurusu açık etkinliğin hem onaylı katılımcısı hem adayı | Düzeldi (örnek veri) |
| Oyunu yayımlanmış takımın üç işi bitmemiş görünüyor | Düzeldi (örnek veri) |
| Arşivdeki üç katılımcının başvurusu, jüri puanı ve sonucu yok | Düzeldi (örnek veri) |
| Teslim tarihi yazılmadıysa süre sonuç töreninden sonra bitiyor | Düzeldi, testi var |
| Puansız oyun sıralamada 0,00 ile birinci | Düzeldi |
| Oturum yokken "QR yoklama başlat", fotoğraf yokken süzgeç, oylama yokken "0 halk oyu" | Düzeldi |
| Yöneticiye kendi takımı, hakedişi, yoklaması gibi boş kişisel bölümler çıkıyor | Düzeldi, testi var |
| Aynı şeyin iki adı: "Mentor desteği" ve "Destek talepleri" | Düzeldi |
| Raporda `member.assign` gibi kodlar | Düzeldi |
| Hızlı ikinci kayıtta yazılan siliniyor | Düzeldi; yük altında e2e yakaladı |

**Semra'nın kararıyla yapıldı (1 Ocak):**

| Konu | Sonuç |
|---|---|
| Biten etkinliğin iki ayrı sayfası | Tek sayfa: `/etkinlik/<ad>` arşivlenmişse `/arsiv/<ad>` adresine gider; takvim, ekip ve panel bağlantısı arşiv sayfasına taşındı |
| Görevler, ikram planı, ekipman teslimi boş | Örnek kayıt eklendi |
| Medya galerisi boş | Altı piksel çizim (`db/seed/media`), gerçek kişi fotoğrafı yok |
