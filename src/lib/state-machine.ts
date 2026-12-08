import { conflict } from "./errors";

/**
 * Tek yerde tanımlı durum makinesi yardımcısı (00-GENEL §4.4).
 * Geçersiz durum geçişlerini `conflict` hatasıyla engeller.
 */
export function defineTransitions<S extends string>(table: Record<S, readonly NoInfer<S>[]>) {
  return {
    table,
    canTransition(from: S, to: S): boolean {
      return (table[from] ?? []).includes(to);
    },
    assertTransition(from: S, to: S, message?: string): void {
      if (!this.canTransition(from, to)) {
        throw conflict(message ?? `Geçersiz durum geçişi: ${from} → ${to}.`);
      }
    },
  };
}

export const APPLICATION_TRANSITIONS = defineTransitions({
  submitted: ["accepted", "waitlisted", "rejected", "withdrawn"],
  accepted: ["declined", "expired", "withdrawn"],
  waitlisted: ["accepted", "rejected", "withdrawn"],
  rejected: [],
  withdrawn: [],
  declined: [],
  expired: [],
} as const);

export const OFFER_TRANSITIONS = defineTransitions({
  pending: ["confirmed", "declined", "expired", "revoked"],
  confirmed: [],
  declined: [],
  expired: [],
  revoked: [],
} as const);

export const PAYROLL_TRANSITIONS = defineTransitions({
  pending: ["approved"],
  approved: ["paid"],
  paid: [],
} as const);
