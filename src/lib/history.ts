/**
 * Bu site açılmadan önce yapılan gerçek Game Jam'ler. Başvurusu, takımı ve oyunu veritabanında olmadığından arşiv kaydı
 * değil, kaynaklı tarihçedir. Yalnızca haberlerde yazan bilgiler girer; öğrenci adı yazılmaz.
 */
export const HISTORY: ReadonlyArray<{ no: string; year: number; detail: string; winners?: [string, string, string]; note?: string; source: string }> = [
  { no: "I", year: 2024, detail: "24 öğrenci, 8 takım", winners: ["Trinova", "Se7en", "Taxi Drivers"], source: "https://www.bauntek.com.tr/bauntek/haber/347" },
  { no: "II", year: 2025, detail: "2 yazılımcı ve 1 tasarımcılık takımlar", winners: ["GirlBoost", "Souls Fedaileri", "Düşbaz Game"], source: "https://balikesir.edu.tr/haberler/baunlu-genc-oyun-gelistiriciler-projelerini-balikesir-teknokentte-sergiledi-202512171248" },
  { no: "III", year: 2026, detail: "16 yazılımcı, 8 tasarımcı", note: "Demo Day: 23 Aralık 2026", source: "https://www.bauntek.com.tr/bauntek/haber/23-aralik-ta-heyecan-dorukta-game-jam-iii-e-hazir-misiniz" },
];
