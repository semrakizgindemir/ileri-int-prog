import type { Metadata } from "next";
import SetPasswordForm from "@/modules/identity/ui/SetPasswordForm";

// Jeton URL'de taşındığı için: Referer ile sızmasın, arama motoru dizinlemesin.
export const metadata: Metadata = { title: "Yeni parola belirle — BAUNTEK Game Jam", referrer: "no-referrer", robots: { index: false, follow: false } };

// Sayfa jetonu DOĞRULAMAZ/TÜKETMEZ (bağlantı önizleyicileri tüketemesin); jeton yalnızca form gönderilince tüketilir.
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Yeni parola belirle</h1>
      <p className="mb-6 mt-1 text-muted">Güvenli bir parola seç. Bu bağlantı tek kullanımlıktır.</p>
      <SetPasswordForm token={token} purpose="password_reset" />
    </>
  );
}
