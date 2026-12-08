import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "./env";

// Geliştirmede hot-reload bağlantıları çoğaltmasın diye havuz globalde tutulur.
const g = globalThis as unknown as { __pool?: Pool };

export function db() {
  g.__pool ??= new Pool({ connectionString: env().DATABASE_URL, max: 10 });
  return drizzle(g.__pool);
}

/** PostgreSQL hata kodu (Drizzle sorgu hatasını sarar; asıl hata `cause` içindedir). */
function pgCode(err: unknown): string | undefined {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.cause?.code ?? e?.code;
}
export const isUniqueViolation = (err: unknown) => pgCode(err) === "23505";
export const isForeignKeyViolation = (err: unknown) => pgCode(err) === "23503";

/** İhlal edilen UNIQUE kısıtının adı (hangi kuralın bozulduğunu kullanıcıya doğru söylemek için). */
export const uniqueConstraint = (err: unknown): string | undefined => {
  const e = err as { constraint?: string; cause?: { constraint?: string } } | null;
  return e?.cause?.constraint ?? e?.constraint;
};
