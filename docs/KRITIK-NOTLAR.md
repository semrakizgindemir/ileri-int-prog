# Kritik notlar — unutulmayacaklar

Bu dosya "sonra yaparız" denen ama atlanırsa puan kaybettiren işleri tutar. Her faza başlamadan **önce** okunur, iş bitince buradan `[x]` ile işaretlenir.

## PDF'ten gelen, atlanmayacak (PDF `docs/Game_Jam_Donem_Projesi.pdf` okundu; ifadeler birebir)
- [x] **Transkript inceleme (PDF 03, 04, 24):** Başvuruda zorunlu (≤10 MB), magic-byte/etkin içerik denetimi, `/api/files/[id]` yetkili indirme, organizatör inceleme ekranı (`studentStatus` onay/ret), kabul 06 & 19 ✅.
- [x] **GitHub API + portfolyo değerlendirmesi (PDF 03, 04):** İsteğe bağlı alan, `github_snapshots` önbelleği + ağırlık ayardan (`selection.github_weight`), kesintide hata kaydı ile sistem çalışır (kabul 21 ✅), `GITHUB_TOKEN` `.env`'den.
- [x] **PDF 02 eksikleri kapandı (Faz 2 / dilim 2):** aşamalar + görünürlük, arka plan, sponsor/eğitmen/organizatör/SSS vitrini, tema geçmişi (değişmez, geri yüklenebilir).
- [x] Faz 3 03/04/05 maddeleri `docs/REQUIREMENTS.md`'ye işlendi.

## Ertelenen teknik borçlar
- [x] Nonce'lu CSP (Faz 9.1 — `src/proxy.ts` + `src/app/layout.tsx`, birim + E2E testli)
- [x] PII içermeyen loglama soyutlaması (`src/lib/log.ts` + ESLint `no-console` + `log.test.ts`)
- [x] `rate_limits` ve süresi dolmuş oturum/jeton temizliği (`cleanupExpiredAuthRecords` + `/api/cron/cleanup`)
- [x] CI'a e2e işi (tarayıcı kurulumu + migrate + seed)
- [x] Landing sahte verisi (`landing-data.ts`) → DB (Faz 2'de bağlandı)

## Açık kararlar
- [ ] Barındırma: Vercel + Neon + Blob/R2 + Resend + Cron **mu**, VPS mi — 2026-12-23: "şimdilik yerelde". PDF 27 canlı HTTPS istiyor; teslimden önce karar verilmeli (`DEPLOY.md`).
- [x] Varsayılan palet: **Yağmur** (karar 2026-12-15; cam ekran açılışı + yandan poster dino)

## Dosya altyapısı borçları (Faz 3 / dilim 1 ile doğdu)
- [ ] **Blob/R2 uygulaması:** `FileStorage` arayüzünün canlı uygulaması (Vercel'de disk yazılamaz). Karar: arayüz arkasında, `getStorage()` tek değişim noktası.
- [x] **Yetim dosya temizliği:** hiçbir başvuruya bağlanmamış yüklemeler (`cleanupOrphanTranscripts` + `/api/cron/cleanup`).
- [x] **Saklama politikası:** transkript seçim/arşiv sonrası yapılandırılabilir sürede (`application.retention_days`, varsayılan 90 gün) `purgeExpiredTranscripts` ile silinir (PDF 24).
- [ ] **PDF taraması sınırlılığı:** yalnızca ham nesne adları taranıyor; sıkıştırılmış nesne akışlarındaki betik görülmez. Hafifletme: indirme `attachment`+`nosniff`+sandbox CSP, satır içi gösterim yok. İleride: ClamAV/harici tarama.
- [x] İndirme ucunun HTTP seviyesinde testi (kabul 06) ve yükleme ucunun testi (kabul 19) — dilim 3.2.

## Oyun yayını (2026-12-22)
- [x] Yerel `GAME_ORIGIN` = `http://127.0.0.1:3000`. **Eski `.env` dosyalarında `localhost:3001` kaldıysa oyunlar açılmaz.**
- [ ] Gerçek bir Godot ve Unity web çıktısını yükleyip dene (Unity: Compression Format = Disabled).
- [ ] Barındırma seçilince istek gövdesi sınırına bak: Vercel fonksiyonları ~4,5 MB'ta keser, oyun zip'i için doğrudan Blob/R2 yüklemesi gerekir.

## Denetim turu (2026-12-23)
- [x] Tüm `datetime-local` girdileri Türkiye saati sayılır: yeni tarih alanında `localDate` (`src/lib/zod-date.ts`) veya `parseLocalTR` kullan.
- [ ] Forma eklenmeden bırakılan görsel yüklemeleri temizlenmiyor.
- [ ] Sunucuda EXIF temizliği yok (tarayıcı yeniden kodluyor).
- [ ] Geliştirme bağımlılıklarında `npm audit` uyarıları (Vitest/drizzle-kit ana sürüm yükseltmesi).
