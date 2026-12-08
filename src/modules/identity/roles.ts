import type { Role } from "./authorization";

// Rol etiketleri (arayüz metni). Hem sunucu sayfaları hem istemci formları kullanır.
export const ROLE_OPTIONS: ReadonlyArray<readonly [Role, string]> = [
  ["organizer", "Organizatör"], ["instructor", "Eğitmen"], ["assistant_instructor", "Yardımcı eğitmen"],
  ["jury", "Jüri"], ["participant", "Katılımcı"], ["applicant", "Başvuran"],
];
export const roleLabel = (r: string) => ROLE_OPTIONS.find(([k]) => k === r)?.[1] ?? r;
