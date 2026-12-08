# Kritik notlar — unutulmayacaklar

Bu dosya "sonra yaparız" denen ama atlanırsa puan kaybettiren işleri tutar. Her faza başlamadan **önce** okunur, iş bitince buradan `[x]` ile işaretlenir.

## PDF'ten gelen, atlanmayacak (PDF `docs/Game_Jam_Donem_Projesi.pdf` okundu; ifadeler birebir)
- [ ] **Transkript inceleme (PDF 03, 04, 24):** Başvuruda zorunlu, **en fazla 10 MB**. Değerlendirmede "filtreleme, **transkript inceleme**, GitHub API ve portfolyo değerlendirmesi". Güvenlik: "özel dosyalara **yetki kontrollü erişim**", izinli tür/içerik/boyut kontrolü, güvenli dosya adı, zararlı dosya kontrolü, depolama kotası, özel/genel dosya ayrımı; **kabul 05–09: başkasının transkriptine erişilemez**; **kabul 19: zararlı/izinsiz dosya reddedilir**. Gerçek öğrenci transkripti repoda/testte yok (sentetik). PDF'te *otomatik metin çıkarma* geçmiyor: bu bir ek özellik olur (kural 7) — yapılacaksa kullanıcıya sorulur; varsayılan = yetkili değerlendiricinin güvenle görüntülemesi.
- [ ] **GitHub API + portfolyo değerlendirmesi (PDF 03, 04):** GitHub adresi/portfolyo başvuruda **isteğe bağlı**; değerlendirmede "GitHub API ve portfolyo değerlendirmesi", "dinamik kriterler ve ağırlıklar" (kural 3: ağırlık ayarlardan). Puanlama formülünü PDF vermiyor → tasarımı bize ait: API verisi (örn. kamuya açık depo/commit sayısı, dil) kriter olarak organizatörün bağımsız puanlarının **yanında** gösterilir/puanlanır, karar insanındır (gerekçeli manuel seçim). **Kabul 22: "GitHub kesintisinde sistem çalışır"** → zaman aşımı, hata kaydı + yeniden deneme, önbellek, ana akış düşmez. Anahtar `.env`'de (repoda yok, kabul/PDF 23).
- [x] **PDF 02 eksikleri kapandı (Faz 2 / dilim 2):** aşamalar + görünürlük, arka plan, sponsor/eğitmen/organizatör/SSS vitrini, tema geçmişi (değişmez, geri yüklenebilir).
- [ ] Faz 3 başında 03/04'ün tam maddelerini (yukarıdaki alıntılar) `docs/REQUIREMENTS.md`'ye bitti-tanımı olarak yaz.

## Ertelenen teknik borçlar
- [ ] Nonce'lu CSP (Faz 9; statik sayfalarla çakışıyor)
- [ ] PII içermeyen loglama soyutlaması
- [ ] `rate_limits` ve süresi dolmuş oturum/jeton temizliği (cron)
- [x] CI'a e2e işi (tarayıcı kurulumu + migrate + seed)
- [ ] Landing sahte verisi (`landing-data.ts`) → DB (Faz 2)

## Açık kararlar
- [ ] Barındırma: Vercel + Neon + Blob/R2 + Resend + Cron **mu**, VPS mi
- [ ] Varsayılan palet: poster (şu an) / night / retro

## Dosya altyapısı borçları (Faz 3 / dilim 1 ile doğdu)
- [ ] **Blob/R2 uygulaması:** `FileStorage` arayüzünün canlı uygulaması (Vercel'de disk yazılamaz). Karar: arayüz arkasında, `getStorage()` tek değişim noktası.
- [ ] **Yetim dosya temizliği:** hiçbir başvuruya bağlanmamış yüklemeler (cron). Başvuru dilimiyle birlikte.
- [ ] **Saklama politikası:** transkript seçim bittikten sonra yapılandırılabilir sürede silinir (PDF 24 "veri saklama/silme").
- [ ] **PDF taraması sınırlılığı:** yalnızca ham nesne adları taranıyor; sıkıştırılmış nesne akışlarındaki betik görülmez. Hafifletme: indirme `attachment`+`nosniff`+sandbox CSP, satır içi gösterim yok. İleride: ClamAV/harici tarama.
- [ ] İndirme ucunun HTTP seviyesinde testi (kabul 06) ve yükleme ucunun testi (kabul 19) — dilim 3.2.
