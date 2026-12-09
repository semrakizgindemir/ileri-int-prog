/**
 * PII'siz yapılandırılmış sunucu loglayıcısı (Faz 9.1 — PDF 23/24).
 * Yalnızca beyaz listedeki alanlar JSON satırı olarak yazılır; e-posta, ad, telefon,
 * öğrenci no, parola, oturum/QR/aktivasyon jetonu ASLA loglanmaz.
 */

const ALLOWED_KEYS = new Set([
  "module",
  "action",
  "actorUserId",
  "eventId",
  "resourceType",
  "resourceId",
  "status",
  "code",
  "durationMs",
  "count",
  "errName",
  "errCode",
]);

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const LONG_SECRET_RE = /\b[A-Za-z0-9_-]{32,}\b/g;

function scrubString(val: string): string {
  return val.replace(EMAIL_RE, "[redacted-email]").replace(LONG_SECRET_RE, "[redacted]").slice(0, 120);
}

export function sanitizeLogMeta(meta: Record<string, unknown> = {}): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (!ALLOWED_KEYS.has(k) || v === undefined || v === null) continue;
    if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    else if (typeof v === "boolean") out[k] = v;
    else if (typeof v === "string") out[k] = scrubString(v);
  }
  return out;
}

export function extractSafeErrorMeta(err: unknown): Record<string, string> {
  if (!err || typeof err !== "object") return { errName: typeof err };
  const e = err as { name?: unknown; code?: unknown; cause?: { code?: unknown } };
  const out: Record<string, string> = {};
  if (typeof e.name === "string") out.errName = scrubString(e.name);
  const code = typeof e.code === "string" ? e.code : typeof e.cause?.code === "string" ? e.cause.code : undefined;
  if (code) out.errCode = scrubString(code);
  return out;
}

export function formatLogLine(level: "info" | "warn" | "error", event: string, meta?: Record<string, unknown>): string {
  return JSON.stringify({
    at: new Date().toISOString(),
    level,
    event: scrubString(event),
    ...sanitizeLogMeta(meta),
  });
}

export function logInfo(event: string, meta?: Record<string, unknown>): void {
  process.stdout.write(`${formatLogLine("info", event, meta)}\n`);
}

export function logWarn(event: string, meta?: Record<string, unknown>): void {
  process.stderr.write(`${formatLogLine("warn", event, meta)}\n`);
}

export function logError(event: string, err?: unknown, meta?: Record<string, unknown>): void {
  const merged = { ...extractSafeErrorMeta(err), ...meta };
  process.stderr.write(`${formatLogLine("error", event, merged)}\n`);
}
