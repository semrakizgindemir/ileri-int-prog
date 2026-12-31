# Sürüm notları

## Yayınlanmadı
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
