# API ve sunucu uçları

Arayüzdeki yazma işlemleri **Next.js Server Action**'dır (`src/modules/<alan>/actions.ts`); dışarıya açık REST API değildir. Aşağıdakiler dosya, dışa aktarma, zamanlayıcı ve oyun sunumu için olan HTTP uçlarıdır.

Ortak kurallar: oturum `__Host-session` çereziyle (http yerelde `session`); yetki her istekte sunucuda (`can()` + etkinlik + sahiplik); yetkisiz erişim **404**; yazma uçlarında `Origin` denetimi (CSRF) ve hız sınırı; hata gövdesi `{ "error": "Türkçe ileti" }`, iç ayrıntı sızmaz.

## Dosya yükleme (gövde = dosyanın ham baytları)
| Yöntem ve yol | Başlık / parametre | Kim | Başarı |
|---|---|---|---|
| `POST /api/events/{slug}/transcript` | `x-file-name` | oturum açmış aday | `201 {fileId,name}` |
| `POST /api/events/{slug}/images?purpose=media\|team` | `x-file-name` | medya: etkinlikte medya yetkisi; team: takım üyesi | `201 {url}` (yalnız PNG/JPEG; 60/saat) |
| `POST /api/events/{slug}/submission/upload` | `x-version-notes` | aktif takım üyesi | `201 {versionId,versionNo,fileCount}` |

## İndirme ve dışa aktarma
| Yöntem ve yol | Kim | İçerik |
|---|---|---|
| `GET /api/files/{id}` | dosya sahibi veya başvuru inceleyen | ek olarak indirilir (`attachment`, sandbox CSP) |
| `GET /api/images/{id}` | herkese açık görsel: herkes; galeri görseli: görme yetkisi olan | PNG/JPEG |
| `GET /api/certificates/{id}/pdf` | belge sahibi veya `certificate.manage` | PDF |
| `GET /api/events/{slug}/reports/export[?format=pdf]` | `report.read` | CSV veya PDF rapor |
| `GET /api/events/{slug}/selection/export` | `application.review` | başvuru CSV'si (formül enjeksiyonuna karşı kaçışlı) |

## Zamanlayıcı
| Yöntem ve yol | Kimlik | İş |
|---|---|---|
| `GET /api/cron/outbox` | `Authorization: Bearer $CRON_SECRET` | planlı duyurular, hatırlatmalar, e-posta kuyruğu |
| `GET /api/cron/cleanup` | aynı | yetim/süresi dolmuş dosyalar, süresi geçen davetler, eski oturum ve jetonlar |

`CRON_SECRET` boşsa uçlar kapalıdır. Kendi sunucusunda bu işler uygulama içinde de çalışır (`src/scheduler.ts`); `SCHEDULER=off` ile kapatılır.

## HTML5 oyun sunumu (yalnızca `GAME_ORIGIN`)
| Yol | Kim |
|---|---|
| `GET /g/{versionId}/{dosya}` | yayınlanmış sürüm, herkes |
| `GET /g/p/{jeton}/{versionId}/{dosya}` | kısa ömürlü imzalı jetonla ön izleme |
