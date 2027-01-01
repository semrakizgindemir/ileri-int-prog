// Ana sayfa sahnesinin SABİT metinleri: süreçteki altı durak (events/progress PHASES ile aynı sıra).
// Etkinlik adı, tarihleri ve oyunlar burada DEĞİL, veritabanındadır (gereksinim 20) — bkz. events/service.ts getLandingData.
export const STOPS = [
  { label: "Başvuru", title: "Fikrini getir", text: "Başvurunu gönder, durumunu panelinden izle." },
  { label: "Seçim", title: "Takımını öğren", text: "Seçilirsen katılımını onaylarsın." },
  { label: "Eğitim", title: "Yağmurda çalış", text: "Eğitim programın ve yoklaman panelinde." },
  { label: "Jam", title: "Oyununu yap", text: "Takımınla üret, süre dolmadan yükle." },
  { label: "Jüri", title: "Jüri oynasın", text: "Oyununu sun, puanını bekle." },
  { label: "Sonuç", title: "Oyunun arşivde", text: "Sonuçlar açıklanır, oyunun oynanmaya devam eder." },
] as const;
