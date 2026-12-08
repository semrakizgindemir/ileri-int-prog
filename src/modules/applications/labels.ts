export const STATUS_LABELS: Record<string, string> = {
  submitted: "Değerlendirme bekliyor", accepted: "Kabul edildi", waitlisted: "Yedek listede", rejected: "Kabul edilmedi", withdrawn: "Geri çekildi", declined: "Daveti reddetti", expired: "Süresi doldu",
};
export const STUDENT_STATUS_LABELS: Record<string, string> = { pending: "İnceleme bekliyor", verified: "Doğrulandı", rejected: "Doğrulanamadı" };
export const CATEGORY_LABELS = { programmer: "Programcı", designer: "Tasarımcı" } as const;
export const GRADE_OPTIONS: ReadonlyArray<readonly [string, string]> = [
  ["0", "Hazırlık"], ["1", "1. sınıf"], ["2", "2. sınıf"], ["3", "3. sınıf"], ["4", "4. sınıf"],
  ["5", "4+ (uzatmalı)"], ["6", "4++ (2+ yıl uzatmalı)"],
];
