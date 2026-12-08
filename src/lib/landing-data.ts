// Ana sayfanın SABİT tanıtım metinleri (süreç anlatımı, roller, kayan yazı). Etkinlik tarihi/adı/arşiv/sayılar
// burada DEĞİL, veritabanındadır (gereksinim 20) — bkz. events/service.ts getLandingData.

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

export const marqueeWords = [
  "UNITY", "GODOT", "PIXEL ART", "GAME DESIGN", "48 SAAT", "JÜRİ", "HALK FAVORİSİ",
  "ARŞİV", "QR YOKLAMA", "TAKIM KUR", "SES TASARIMI", "HTML5",
];
