# Yetki matrisi

`src/modules/identity/authorization.ts` içindeki `can()` fonksiyonundan üretildi (varsayılan: **reddet**). Etkinlik rolleri yalnızca kendi etkinliklerinde geçerlidir; bir kişi birden çok role sahip olabilir.

| Eylem | Açıklama | Sistem yöneticisi | Organizatör | Eğitmen | Yrd. eğitmen | Jüri | Katılımcı | Başvuran |
|---|---|---|---|---|---|---|---|---|
| `user.manage` | hesap açma/pasifleştirme — yalnızca sistem yöneticisi | ✔ | · | · | · | · | · | · |
| `event.create` | yeni etkinlik açma — yalnızca sistem yöneticisi | ✔ | · | · | · | · | · | · |
| `catalog.manage` | fakülte/bölüm listesi yönetimi — yalnızca sistem yöneticisi | ✔ | · | · | · | · | · | · |
| `profile.update` | profili güncelleme — kendi profili | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| `event.panel.access` | etkinliğin iç paneline girme — etkinlikte rolü olan | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | · |
| `event.manage` | etkinlik ayarları | ✔ | ✔ | · | · | · | · | · |
| `member.manage` | etkinliğe kişi/rol atama | ✔ | ✔ | · | · | · | · | · |
| `application.review` | başvuruları, transkriptleri inceleme/değerlendirme | ✔ | ✔ | · | · | · | · | · |
| `training.manage` | eğitim takvimi ve eğitmen atama | ✔ | ✔ | · | · | · | · | · |
| `training.teach` | materyal paylaşımı ve soru-cevap yanıtlama | ✔ | ✔ | ✔ | ✔ | · | · | · |
| `attendance.manage` | manuel yoklama, QR üretme, devam raporu | ✔ | ✔ | ✔ | ✔ | · | · | · |
| `attendance.checkin` | QR ile kendi yoklamasını verme | ✔ | · | · | · | · | ✔ | · |
| `payroll.manage` | tarife, hakediş onayı, düzeltme, ödeme | ✔ | ✔ | · | · | · | · | · |
| `payroll.view_own` | yalnızca kendi hakedişini görme | ✔ | ✔ | ✔ | ✔ | · | · | · |
| `creative.submit` | kendi yaratıcı girdisini gönderme/düzenleme | ✔ | · | · | · | · | ✔ | · |
| `creative.manage` | eksik yaratıcı girdi takibi | ✔ | ✔ | · | · | · | · | · |
| `team.manage` | takım oluşturma, üye taşıma/çıkarma | ✔ | ✔ | · | · | · | · | · |
| `jam.manage` | yarışma teması, süre uzatma | ✔ | ✔ | · | · | · | · | · |
| `jam.support` | destek taleplerini yanıtlama | ✔ | ✔ | ✔ | ✔ | · | · | · |
| `submission.manage` | oyun yayın onayı/reddi | ✔ | ✔ | · | · | · | · | · |
| `judging.manage` | jüri kriterleri, atama, ödül ve sonuç yayını | ✔ | ✔ | · | · | · | · | · |
| `judging.score` | kendisine atanmış oyunları puanlama | ✔ | · | · | · | ✔ | · | · |
| `announcement.manage` | duyuru oluşturma ve planlama | ✔ | ✔ | · | · | · | · | · |
| `certificate.manage` | sertifika üretme ve iptal etme | ✔ | ✔ | · | · | · | · | · |
| `media.moderate` | medya moderasyonu ve herkese açık albüm | ✔ | ✔ | · | · | · | · | · |
| `budget.manage` | sponsor, bütçe, gider, envanter | ✔ | ✔ | · | · | · | · | · |
| `report.read` | yönetim raporları ve istatistikler | ✔ | ✔ | · | · | · | · | · |
| `training.access` | eğitim kampı takvim/materyal/soru-cevap erişimi | ✔ | ✔ | ✔ | ✔ | · | ✔ | · |
| `attendance.access` | yoklama ekranı erişimi (QR üretme/manuel/tarama) | ✔ | ✔ | ✔ | ✔ | · | ✔ | · |
| `team.access` | takım ve çalışma alanı erişimi | ✔ | ✔ | · | · | · | ✔ | · |
| `jam.access` | Game Jam süreç ekranı erişimi | ✔ | ✔ | ✔ | ✔ | · | ✔ | · |
| `submission.access` | oyun teslim ekranı erişimi | ✔ | ✔ | · | · | · | ✔ | · |
| `certificate.access` | sertifikalarım / sertifika yönetimi erişimi | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | · |
| `media.access` | medya galerisi erişimi | ✔ | ✔ | ✔ | ✔ | · | ✔ | · |

## Rol dışında uygulanan kurallar
- **Sahiplik:** başvuru, transkript, hakediş, sertifika ve bildirim sorguları `user_id` ile süzülür.
- **Takım üyeliği:** takım ve teslim işlemleri her istekte veritabanındaki aktif üyelikten denetlenir.
- **Jüri ataması:** jüri yalnızca atandığı oyunu puanlar; kendi takımını puanlayamaz.
- **Arşiv:** arşivlenmiş etkinliğe yazma reddedilir (`assertNotArchived`, 35 işlem testli). İstisna: ödemeyi kapatma, sertifika iptali, fotoğraf denetimi.
- **Örnek giriş:** `DEMO_LOGIN=1` iken parolasız; yetkiyi değiştirmez.
- **Yanıt:** yetkisiz erişim 404 döner (kaynağın varlığı sızdırılmaz).
- **Herkese açık:** yayınlanmış etkinlik sayfası, arşiv, yayınlanmış oyun ve sertifika doğrulama oturum istemez.
