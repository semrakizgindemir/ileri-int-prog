import type { Actor, Role } from "@/modules/identity/authorization";
import type { Tone } from "./ui";

export const ROLE_LABELS: Record<Role, string> = {
  organizer: "Organizatör",
  instructor: "Eğitmen",
  assistant_instructor: "Yardımcı eğitmen",
  jury: "Jüri",
  participant: "Katılımcı",
  applicant: "Başvuru adayı",
};

export const EVENT_STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: "Taslak", tone: "neutral" },
  published: { label: "Yayında", tone: "ok" },
  archived: { label: "Arşivde", tone: "info" },
};

export const APPLICATION_TONE: Record<string, Tone> = {
  submitted: "warn", accepted: "ok", waitlisted: "info", rejected: "danger", withdrawn: "neutral", declined: "neutral", expired: "neutral",
};
export const STUDENT_TONE: Record<string, Tone> = { pending: "warn", verified: "ok", rejected: "danger" };

export const GAME_STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: "Taslak", tone: "neutral" },
  submitted: { label: "Yayın onayı bekliyor", tone: "warn" },
  published: { label: "Yayında", tone: "ok" },
  rejected: { label: "Reddedildi", tone: "danger" },
};

export function workspaceTitleFor(actor: Actor, eventId?: string): string {
  if (actor.isSystemAdmin) return "Sistem yöneticisi";
  const set = new Set((eventId ? actor.memberships.filter((m) => m.eventId === eventId) : actor.memberships).map((m) => m.role));
  const first = (["organizer", "instructor", "assistant_instructor", "jury", "participant"] as const).find((r) => set.has(r));
  return ROLE_LABELS[first ?? "applicant"];
}
