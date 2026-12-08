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
  | "application.review"; // başvuruları, transkriptleri inceleme/değerlendirme

export type Actor = {
  userId: string;
  isSystemAdmin: boolean;
  memberships: ReadonlyArray<{ eventId: string; role: Role }>;
};

export type Resource = { eventId?: string; ownerUserId?: string };

// Rol → etkinlik kapsamlı yetkiler. Yeni modüller kendi eylemlerini buraya ekler.
const ROLE_ACTIONS: Record<Role, ReadonlySet<Action>> = {
  organizer: new Set<Action>(["event.panel.access", "event.manage", "member.manage", "application.review"]),
  instructor: new Set<Action>(["event.panel.access"]),
  assistant_instructor: new Set<Action>(["event.panel.access"]),
  jury: new Set<Action>(["event.panel.access"]),
  participant: new Set<Action>(["event.panel.access"]),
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
