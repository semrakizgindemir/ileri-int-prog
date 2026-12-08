# Sistem akışı (uçtan uca)

```mermaid
flowchart TD
  A[Öğrenci: BAÜN e-postasıyla kayıt] --> B[E-posta etkinleştirme]
  B --> C[Başvuru formu + transkript yükleme + GitHub/portfolyo]
  C -->|DB UNIQUE: mükerrer yok| D[(applications)]
  D --> E[Organizatör: transkript inceleme → öğrenci durumu doğrulandı/reddedildi]
  D --> G[GitHub anlık görüntü işi: zaman aşımı, önbellek, hata toleranslı]
  E --> F[Bağımsız puanlar + özel notlar]
  G --> H
  F --> H[Seçim turu: filtre → puan → sınıf-adil yerleştirme]
  H --> I[Öneri: asil / yedek / elenen + 'neden?' ]
  I --> J[Organizatör gerekçeli değişiklik → Kesinleştir]
  J --> K[Sonuçları yayınla: davetler + e-posta kuyruğu aynı transaction]
  K --> L{Davet yanıtı}
  L -->|Kabul| M[participant rolü]
  L -->|Vazgeç / süre doldu| N[Yedekten yükseltme: aynı sınıf öncelikli]
  N --> K2[Yeni davet + e-posta]
  M --> O[Eğitim · QR yoklama · devam oranı · yaratıcı girdi]
  O --> P[Takım oluşturma: dengeli + tohumlu]
  P --> Q[Jam: zamanlı tema · görev/devlog · süre uzatma]
  Q --> R[Oyun sürümleri → kesinleştirme → yayın onayı → ayrı origin'de sandbox]
  R --> S[Jüri puanı → onaylı kilit → sıralama/ödül · halk oyu]
  S --> T[Sertifika + QR doğrulama · iptal]
  S --> U[Arşiv · raporlar]
```

## Dikkat edilecek mekanizmalar (neden bozulmasın)
| Risk | Önlem |
|---|---|
| Çift başvuru / çift kabul / çift oy | DB UNIQUE + kısmi UNIQUE + `ON CONFLICT`; servis kilidi yetmez, DB son savunma |
| Kontenjan aşımı (eşzamanlı) | `admission_pools` + kapasite tetikleyicisi + advisory kilit |
| Cron çalışmazsa | Zamana bağlı kurallar her istekte sunucu saatiyle; cron yalnızca yan etki (e-posta, yükseltme) |
| E-posta çökmesi | Outbox aynı transaction'da, yeniden deneme, yönetim panelinde durum + yeniden gönder |
| GitHub çökmesi | Ayrı iş, zaman aşımı, önbellek; skor yoksa bileşen düşer, sistem durmaz |
| Yetki sızıntısı | `can()` varsayılan RED; kaynak sahipliği kayıttan; başkasının kaydı 404; liste sorguları SQL'de filtrelenir |
| Takımdan ayrılan üye | Her istekte aktif üyelik sorgusu, önbellek yok |
| Tema/sonuç erken sızıntısı | Veri yalnızca kapı fonksiyonundan çıkar; zaman kapısı her istekte |
| Onaylı puan/hakediş değişimi | DB tetikleyicisi + düzeltme = yeni satır |
| Zararlı dosya/oyun | Magic-byte, boyut, zip sınırları, yol normalizasyonu, ayrı origin + sandbox (`allow-same-origin` yok) |
| Kişisel veri sızıntısı | Açık sütun listeleri, `select *` yok, arşiv/rapor/CSV'de kişisel alan yok, log'da PII yok |
