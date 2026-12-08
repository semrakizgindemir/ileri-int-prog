/** Form sonucu: hata (role=alert) veya başarı (role=status). */
export default function FormMessage({ error, ok }: { error?: string; ok?: string }) {
  if (error) return <p role="alert" className="border-[3px] border-red-700 bg-red-50 px-3 py-2 text-sm font-medium text-red-800">{error}</p>;
  if (ok) return <p role="status" className="border-[3px] border-accent bg-surface-2 px-3 py-2 text-sm font-medium">{ok}</p>;
  return null;
}
