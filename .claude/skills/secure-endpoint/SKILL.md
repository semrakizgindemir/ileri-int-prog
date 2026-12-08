---
name: secure-endpoint
description: Her route handler, server action, API veya yetki gerektiren sayfa yazarken/incelerken kullan. Kimlik, rol+etkinlik+sahiplik yetkisi, IDOR/BOLA, CSRF, doğrulama, hız sınırı, güvenli hata ve denetim kaydı kontrol listesi. "Endpoint ekle", "yetki kontrolü", "güvenlik açığı var mı" isteklerinde tetiklenir.
---

# Güvenli uç nokta kontrol listesi (PDF 22–24, 20 puanlık alan)

Her giriş noktası şu sırayı izler; sıra bozulmaz:

1. **Kimlik:** Oturum sunucuda çerezden okunur ve veritabanında doğrulanır (hash'li jeton, süre, iptal edilmemiş). Oturum yoksa 401.
2. **Yetki (sunucuda, her istekte):** `can(user, action, resource)` — rol **etkinlik bazlı** (`event_memberships`) ve **kaynak sahipliği** ile birlikte. Arayüzde butonu gizlemek yetki değildir.
3. **IDOR/BOLA:** URL/body'deki `id` asla tek başına güvenilmez. Kaynağı çekerken sahiplik/etkinlik koşulunu sorguya koy (`WHERE id = $1 AND event_id = $2 AND owner = $3`) veya çektikten sonra yetkiyi kaynakla kontrol et. Başkasının kaydı için 404 (varlığı sızdırma).
4. **Doğrulama:** Zod şeması; bilinmeyen alanları at (`strict`/`strip`); uzunluk, tür, aralık, enum. İstemci doğrulaması sunucunun yerine geçmez.
5. **CSRF:** Durum değiştiren isteklerde SameSite=Lax/Strict çerez + origin kontrolü veya jeton. GET asla durum değiştirmez.
6. **Hız sınırı:** Giriş, şifre sıfırlama, başvuru, oy, QR yoklama, dosya yükleme uçlarında IP + hesap bazlı. Başarısız girişte artan bekleme.
7. **SQL:** Yalnızca Drizzle/parametreli sorgu; string birleştirerek SQL yok. Dinamik sıralama/filtre alanları izin listesinden.
8. **XSS:** Kullanıcı girdisini `dangerouslySetInnerHTML` ile basma. Zengin metin gerekiyorsa temizleyici + izin listesi. Kullanıcı URL'lerini (`href`) şema izin listesiyle (`https`) doğrula.
9. **Eş zamanlılık:** Kontenjan, oy, mükerrer kayıt, QR yoklama gibi yarışa açık işlemler `transaction` + kilit (`SELECT … FOR UPDATE`) veya veritabanı UNIQUE kısıtı ile korunur; "önce kontrol et sonra yaz" yetmez.
10. **Hata:** Kullanıcıya genel mesaj; yığın izi/SQL/yol sızdırma. Ayrıntı yalnızca sunucu logunda.
11. **Denetim:** Kritik işlem (giriş, yetki değişimi, onay/ret, hakediş, puan onayı, silme, dışa aktarma) `audit_log`'a: kim, ne, hangi kaynak, ne zaman. Loga parola/jeton/öğrenci no/transkript yazma.
12. **Sır:** Anahtarlar yalnızca ortam değişkeninden (`src/lib/env.ts` doğrular); istemciye (`NEXT_PUBLIC_*`) veya repoya girmez.

## Veri sızıntısı
- Yanıtlara yalnızca gereken alanları seç (DTO); `select *` ile satırı olduğu gibi döndürme (parola özeti, öğrenci no, transkript yolu, ücret).
- Kişisel veri (öğrenci no, telefon, transkript, ücret) rol/sahiplik dışında görünmez; arşiv ve genel sayfalarda hiç yayınlanmaz.

## Gözden geçirme sorusu
"Başka bir kullanıcının/etkinliğin kimliğini bu isteğe koysam ne olur?" Cevap "çalışır" ise açık vardır. Her yeni uç için bunu çalıştıran bir negatif test yaz (`write-tests`).
