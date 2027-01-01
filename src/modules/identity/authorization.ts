// Yetki kararı SAF bir fonksiyondur (veritabanına dokunmaz): kolay test edilir, her yerde aynı kural işler.
export type Role = "organizer" | "instructor" | "assistant_instructor" | "jury" | "participant" | "applicant";

export type Action =
  | "user.manage"        // hesap açma/pasifleştirme — yalnızca sistem yöneticisi
  | "event.create"       // yeni etkinlik açma — yalnızca sistem yöneticisi
  | "catalog.manage"     // fakülte/bölüm listesi yönetimi — yalnızca sistem yöneticisi
  | "profile.update"     // profili güncelleme — kendi profili
  | "event.panel.access" // etkinliğin iç paneline girme — etkinlikte rolü olan
  | "event.manage"       // etkinlik ayarları
  | "member.manage"      // etkinliğe kişi/rol atama
  | "application.review" // başvuruları, transkriptleri inceleme/değerlendirme
  | "training.manage"    // eğitim takvimi ve eğitmen atama
  | "training.teach"     // materyal paylaşımı ve soru-cevap yanıtlama
  | "attendance.manage"  // manuel yoklama, QR üretme, devam raporu
  | "attendance.checkin" // QR ile kendi yoklamasını verme
  | "payroll.manage"     // tarife, hakediş onayı, düzeltme, ödeme
  | "payroll.view_own"   // yalnızca kendi hakedişini görme
  | "creative.submit"    // kendi yaratıcı girdisini gönderme/düzenleme
  | "creative.manage"    // eksik yaratıcı girdi takibi
  | "team.manage"        // takım oluşturma, üye taşıma/çıkarma
  | "jam.manage"         // yarışma teması, süre uzatma
  | "jam.support"        // destek taleplerini yanıtlama
  | "submission.manage"  // oyun yayın onayı/reddi
  | "judging.manage"     // jüri kriterleri, atama, ödül ve sonuç yayını
  | "judging.score"      // kendisine atanmış oyunları puanlama
  | "announcement.manage"// duyuru oluşturma ve planlama
  | "certificate.manage" // sertifika üretme ve iptal etme
  | "media.moderate"     // medya moderasyonu ve herkese açık albüm
  | "budget.manage"      // sponsor, bütçe, gider, envanter
  | "report.read"        // yönetim raporları ve istatistikler
  | "training.access"    // eğitim kampı takvim/materyal/soru-cevap erişimi
  | "attendance.access"  // yoklama ekranı erişimi (QR üretme/manuel/tarama)
  | "team.access"        // takım ve çalışma alanı erişimi
  | "jam.access"         // Game Jam süreç ekranı erişimi
  | "submission.access"  // oyun teslim ekranı erişimi
  | "certificate.access" // sertifikalarım / sertifika yönetimi erişimi
  | "media.access";      // medya galerisi erişimi

export type Actor = {
  userId: string;
  isSystemAdmin: boolean;
  memberships: ReadonlyArray<{ eventId: string; role: Role }>;
};

export type Resource = { eventId?: string; ownerUserId?: string };

// Rol → etkinlik kapsamlı yetkiler. Her rol YALNIZCA kendi iş akışına ait ekranlara erişebilir.
const ROLE_ACTIONS: Record<Role, ReadonlySet<Action>> = {
  organizer: new Set<Action>([
    "event.panel.access", "event.manage", "member.manage", "application.review",
    "training.manage", "training.teach", "training.access",
    "attendance.manage", "attendance.access",
    "payroll.manage", "payroll.view_own",
    "creative.manage",
    "team.manage", "team.access",
    "jam.manage", "jam.support", "jam.access",
    "submission.manage", "submission.access",
    "judging.manage",
    "announcement.manage", "certificate.manage", "certificate.access",
    "media.moderate", "media.access",
    "budget.manage", "report.read",
  ]),
  instructor: new Set<Action>([
    "event.panel.access", "training.teach", "training.access",
    "attendance.manage", "attendance.access",
    "payroll.view_own",
    "jam.support", "jam.access",
    "certificate.access", "media.access",
  ]),
  assistant_instructor: new Set<Action>([
    "event.panel.access", "training.teach", "training.access",
    "attendance.manage", "attendance.access",
    "payroll.view_own",
    "jam.support", "jam.access",
    "certificate.access", "media.access",
  ]),
  jury: new Set<Action>([
    "event.panel.access", "judging.score", "certificate.access",
  ]),
  participant: new Set<Action>([
    "event.panel.access", "training.access",
    "attendance.checkin", "attendance.access",
    "creative.submit",
    "team.access", "jam.access", "submission.access",
    "certificate.access", "media.access",
  ]),
  applicant: new Set<Action>([]),
};

/** Varsayılan: REDDET. Etkinlik kapsamlı eylem etkinlik belirtilmeden asla izinli olmaz. */
/**
 * Kişinin etkinlikte gerçekten bu rolü var mı? Yetki değil, ekran içindir: sistem yöneticisi her şeyi yapabilir
 * ama katılımcı ya da jüri değildir; "yoklamanı ver" gibi kişisel bölümler ona gösterilmez.
 */
export function hasRole(actor: Actor | null, eventId: string, role: Role): boolean {
  return !!actor?.memberships.some((m) => m.eventId === eventId && m.role === role);
}

export function can(actor: Actor | null, action: Action, resource: Resource = {}): boolean {
  if (!actor) return false;
  if (actor.isSystemAdmin) return true;
  switch (action) {
    case "user.manage":
    case "event.create":
    case "catalog.manage":
      return false;
    case "profile.update":
      return resource.ownerUserId !== undefined && resource.ownerUserId === actor.userId;
    default: {
      if (!resource.eventId) return false;
      return actor.memberships.some((m) => m.eventId === resource.eventId && ROLE_ACTIONS[m.role].has(action));
    }
  }
}
