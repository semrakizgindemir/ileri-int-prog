// Landing sayfası için GEÇİCİ örnek içerik. Faz 2'de veritabanından
// (etkinlik, aşama, sponsor, arşiv) okunacak; kaynak kodda sabit kalmayacak (gereksinim 20).

export const nextEvent = {
  name: "BAUNTEK",
  kind: "Oyun Geliştirme Kampı + Game Jam II",
  tagline: "Kendi oyununu geliştirmek isteyen tüm BAÜN öğrencileri başvurabilir.",
  deadline: "24 Kasım",
  startsAt: "2027-03-20T10:00:00+03:00",
};

export const stats = [
  { label: "Katılımcı", value: 240 },
  { label: "Takım", value: 64 },
  { label: "Oyun", value: 58 },
  { label: "Eğitim saati", value: 36 },
];

export const phases = [
  { key: "apply", title: "Başvuru", desc: "BAÜN e-postanla başvur, transkriptini yükle, kategorini seç.", icon: "🎟️" },
  { key: "select", title: "Seçim", desc: "Puanlama, asil/yedek listeler ve kabul e-postası.", icon: "🧮" },
  { key: "camp", title: "Eğitim Kampı", desc: "Unity, Godot, sanat ve ses eğitimleri; QR ile yoklama.", icon: "🏕️" },
  { key: "jam", title: "Game Jam", desc: "Tema açıklanır, takımlar kurulur, geri sayım başlar.", icon: "⏱️" },
  { key: "judge", title: "Jüri", desc: "Bağımsız puanlar, halk favorisi ve ödüller.", icon: "🏆" },
  { key: "archive", title: "Arşiv", desc: "Oyunlar, sonuçlar ve fotoğraflar kalıcı sayfada.", icon: "📼" },
];

export const roles = [
  { title: "Katılımcı", desc: "Başvurunu, takımını, görevlerini ve teslim sürümlerini tek yerden yönet.", span: "md:col-span-2", tone: "accent" },
  { title: "Organizatör", desc: "Seçim, kontenjan, bütçe ve raporlar.", span: "", tone: "accent-2" },
  { title: "Eğitmen", desc: "Materyal, yoklama, hakediş.", span: "", tone: "accent-3" },
  { title: "Jüri", desc: "Kriterlere göre bağımsız değerlendirme, taslak ve geri bildirim.", span: "md:col-span-2", tone: "accent" },
] as const;

export const archive = [
  { year: 2026, name: "BAUNTEK Game Jam I", theme: "“Kaybolan Harita”", games: 21, hue: 170 },
  { year: 2025, name: "Pixel Camp", theme: "“Son Can”", games: 17, hue: 330 },
  { year: 2024, name: "BAÜN Jam #1", theme: "“Döngü”", games: 14, hue: 48 },
];

export const marqueeWords = [
  "UNITY", "GODOT", "PIXEL ART", "GAME DESIGN", "48 SAAT", "JÜRİ", "HALK FAVORİSİ",
  "ARŞİV", "QR YOKLAMA", "TAKIM KUR", "SES TASARIMI", "HTML5",
];
