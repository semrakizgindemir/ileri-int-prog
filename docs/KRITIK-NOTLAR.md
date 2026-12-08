# Kritik notlar — unutulmayacaklar

Bu dosya "sonra yaparız" denen ama atlanırsa puan kaybettiren işleri tutar. Her faza başlamadan **önce** okunur, iş bitince buradan `[x]` ile işaretlenir.

## PDF'ten gelen, atlanmayacak (kullanıcı vurgusu)
- [ ] **Transkript PDF okuma/inceleme (PDF 03–04, Faz 3):** Öğrenci durumu OBS olmadan transkriptle doğrulanır. Yetkili değerlendirici transkripti güvenle görüntüler; mümkünse metin çıkarma (ad, bölüm, sınıf, not ortalaması) ile **öneri** üretilir, karar insanındır. Kurallar: yükleme `secure-uploads` (magic bytes `%PDF-`, ≤10 MB, özel depolama, yetkili erişim, güvenli ad); PDF ayrıştırıcı sunucuda zaman/bellek sınırlı çalışır; ayrıştırma başarısızsa süreç düşmez (elle inceleme). Gerçek öğrenci transkripti repoya/teste ASLA girmez; testte sentetik PDF.
- [ ] **GitHub skorlama / portfolyo değerlendirme (PDF 04, Faz 3):** Adayın GitHub profili/deposu (kamuya açık veri) GitHub API ile okunur, **yapılandırılabilir kriter/ağırlıkla** puana çevrilir ve organizatörün bağımsız puanlarının yanında ayrı bir bileşen olarak gösterilir. Kurallar: API anahtarı `.env`'de (repoda yok); hız sınırı/kesinti olunca ana akış düşmez (kayıt + yeniden deneme, önbellek); aday GitHub adı doğrulanır (SSRF/enjeksiyon yok); skor formülü ayarlardan gelir, sabit kodlanmaz (kural 3); skor tek başına karar vermez, gerekçeli manuel seçim yolu kalır.
- [ ] Faz 3 başında bu iki maddenin PDF'teki **tam ifadesini** `docs/REQUIREMENTS.md` 03/04'e kopyala ve bitti tanımını ona göre yaz.

## Ertelenen teknik borçlar
- [ ] Nonce'lu CSP (Faz 9; statik sayfalarla çakışıyor)
- [ ] PII içermeyen loglama soyutlaması
- [ ] `rate_limits` ve süresi dolmuş oturum/jeton temizliği (cron)
- [ ] CI'a e2e işi (tarayıcı kurulumu + migrate + seed)
- [ ] Landing sahte verisi (`landing-data.ts`) → DB (Faz 2)

## Açık kararlar
- [ ] Barındırma: Vercel + Neon + Blob/R2 + Resend + Cron **mu**, VPS mi
- [ ] Varsayılan palet: poster (şu an) / night / retro
