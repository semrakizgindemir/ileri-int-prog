// Arayüz etiketleri (sunucu sayfaları ve istemci formları birlikte kullanır; "use client" dosyasına konmaz).
export const STAGE_LABELS = { application: "Başvuru", training: "Eğitim", competition: "Yarışma", result: "Sonuç" } as const;

export const SHOWCASE_LABELS = {
  sponsor: { plural: "Sponsorlar", title: "Sponsor adı", body: "Açıklama (isteğe bağlı)" },
  instructor: { plural: "Eğitmenler", title: "Ad soyad", body: "Kısa tanıtım (isteğe bağlı)" },
  organizer: { plural: "Organizatörler", title: "Ad soyad", body: "Görevi / tanıtım (isteğe bağlı)" },
  faq: { plural: "Sıkça sorulan sorular", title: "Soru", body: "Yanıt" },
} as const;
