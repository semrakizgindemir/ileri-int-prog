# Performans, Sorgu Bütçesi ve Yük Testi Raporu (Faz 9.2)

Bu belgedeki tüm ölçümler `npm run test:perf` (`tests/perf/perf.test.ts`) komutuyla yerel PostgreSQL 16 test veritabanında gerçekten çalıştırılarak elde edilmiştir.

## 1. Ölçek Testi (2.000 Başvuru · 400 Katılımcı · 100 Takım · 100 Oyun)

| Senaryo | Hedef | Ölçülen (p95 / süre) | SQL Sorgu Sayısı | Sonuç |
|---|---|---|---|---|
| `autoAssignSelection` (2.000 aday sınıf-adil sıralama + karar yazımı) | `< 3000 ms` | **333,5 ms** | **7 sorgu** | ✅ |
| `listApplicationsForReview` (2.000 başvuru, 5 koşum p95) | `< 300 ms` | **76,2 ms** | **6 sorgu** | ✅ |
| `getEventReport` (huni + fakülte + kategori + outbox, 5 koşum p95) | `< 500 ms` | **18,7 ms** | **9 sorgu** | ✅ |

### Uygulanan Performans İyileştirmeleri (N+1 & Bind-Param Eliminasyonu)
1. **Ayar sorgu birleştirme (`getSettingsSnapshot`):** `selection/service.ts` içinde 10 ayrı `getSetting()` çağrısı tek `SELECT * FROM event_settings WHERE event_id = $1` sorgusuna indirildi.
2. **8.000 bind parametresinden 3 parametreye:** `listApplicationsForReview` içindeki `IN ($1..$2000)` değerlendirme/GitHub/önceki-ret sorguları `INNER JOIN applications WHERE event_id = $1` ile tek parametreli indeks taramasına dönüştürüldü → **879 ms → 76,2 ms (11,5× hızlanma)**.
3. **Toplu karar yazımı (`batchUpsertDecisions` + `batchUpdateApplicationStatus`):** 2.000 başvuruluk `autoAssignSelection` işleminde 4.000 bireysel `INSERT`/`UPDATE` yerine 500'lük parçalı çok satırlı `INSERT … ON CONFLICT DO UPDATE` ve durum bazlı `UPDATE` kullanıldı → **~4.020 sorgu → 7 sorgu**.

## 2. 100 Paralel Eşzamanlı Yük Testi

| Senaryo | Eşzamanlı İstek | Süre | Tutarlılık Sonucu |
|---|---|---|---|
| Kabul daveti kontenjan yarışı (`quota = 15`) | 100 paralel `issueOffer` | **1.079,8 ms** | Tam **15** davet oluşturuldu, 85 `conflict` (0 aşım) ✅ |
| Halk favorisi oylaması (100 kullanıcı × 2 oy) | 200 paralel `castPublicVote` | **391,7 ms** | Tam **100** oy kaydedildi, 100 `conflict` (0 kayıp/çift) ✅ |

## 3. PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` Çıktıları

### `applications` (`event_id`, `status` bileşik indeks taraması)
```text
Index Scan using applications_event_status_idx on applications  (cost=0.28..6.05 rows=1 width=36) (actual time=0.010..0.015 rows=60 loops=1)
  Index Cond: ((event_id = '...') AND (status = 'accepted'::text))
  Buffers: shared hit=4
Planning Time: 0.117 ms
Execution Time: 0.339 ms
```

### `event_memberships` (401 satırlık tek etkinlik — PostgreSQL maliyete göre 5 blokluk taramayı seçti)
```text
Aggregate  (cost=12.02..12.03 rows=1 width=8) (actual time=0.041..0.041 rows=1 loops=1)
  Buffers: shared hit=5
  ->  Seq Scan on event_memberships  (cost=0.00..11.02 rows=400 width=0) (actual time=0.007..0.028 rows=400 loops=1)
        Filter: ((event_id = '...') AND (role = 'participant'::event_role))
        Rows Removed by Filter: 1
        Buffers: shared hit=5
Planning Time: 0.040 ms
Execution Time: 0.049 ms
```
Not: `event_memberships` tablosunda `event_memberships_event_idx` mevcuttur; birden çok etkinlik biriktiğinde planlayıcı otomatik olarak bu indeksi kullanır.
