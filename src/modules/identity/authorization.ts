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
  | "report.read";       // yönetim raporları ve istatistikler

export type Actor = {
  userId: string;
  isSystemAdmin: boolean;
  memberships: ReadonlyArray<{ eventId: string; role: Role }>;
};

export type Resource = { eventId?: string; ownerUserId?: string };

// Rol → etkinlik kapsamlı yetkiler. Yeni modüller kendi eylemlerini buraya ekler.
const ROLE_ACTIONS: Record<Role, ReadonlySet<Action>> = {
  organizer: new Set<Action>([
    "event.panel.access", "event.manage", "member.manage", "application.review",
    "training.manage", "training.teach", "attendance.manage", "payroll.manage", "payroll.view_own", "creative.manage",
    "team.manage", "jam.manage", "jam.support", "submission.manage", "judging.manage",
    "announcement.manage", "certificate.manage", "media.moderate", "budget.manage", "report.read",
  ]),
  instructor: new Set<Action>(["event.panel.access", "training.teach", "attendance.manage", "payroll.view_own", "jam.support"]),
  assistant_instructor: new Set<Action>(["event.panel.access", "training.teach", "attendance.manage", "payroll.view_own", "jam.support"]),
  jury: new Set<Action>(["event.panel.access", "judging.score"]),
  participant: new Set<Action>(["event.panel.access", "attendance.checkin", "creative.submit"]),
  applicant: new Set<Action>([]),
};

/** Varsayılan: REDDET. Etkinlik kapsamlı eylem etkinlik belirtilmeden asla izinli olmaz. */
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
