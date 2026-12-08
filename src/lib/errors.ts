/** İş kuralı hataları. Servis katmanı bunları fırlatır; kullanıcıya yalnızca güvenli mesaj gider. */
export type ErrorCode = "validation" | "unauthenticated" | "forbidden" | "not_found" | "conflict" | "rate_limited";

const STATUS: Record<ErrorCode, number> = {
  validation: 400, unauthenticated: 401, forbidden: 403, not_found: 404, conflict: 409, rate_limited: 429,
};

export class AppError extends Error {
  readonly status: number;
  constructor(readonly code: ErrorCode, message: string) {
    super(message);
    this.name = "AppError";
    this.status = STATUS[code];
  }
}

export const validationError = (m: string) => new AppError("validation", m);
export const unauthenticated = (m = "Oturum açmanız gerekiyor.") => new AppError("unauthenticated", m);
export const forbidden = (m = "Bu işlem için yetkiniz yok.") => new AppError("forbidden", m);
export const notFound = (m = "Kayıt bulunamadı.") => new AppError("not_found", m);
export const conflict = (m: string) => new AppError("conflict", m);
export const rateLimited = (m = "Çok fazla deneme. Lütfen biraz bekleyin.") => new AppError("rate_limited", m);

/** Beklenmeyen hatalarda iç ayrıntı (SQL, yığın izi, yol) kullanıcıya sızmaz; yalnızca sunucu logunda kalır. */
export function toPublicError(err: unknown): { status: number; code: ErrorCode | "internal"; message: string } {
  if (err instanceof AppError) return { status: err.status, code: err.code, message: err.message };
  return { status: 500, code: "internal", message: "Beklenmeyen bir hata oluştu." };
}
