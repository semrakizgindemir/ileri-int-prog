import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/modules/identity/context";
import { PasswordForm, ProfileForm } from "@/modules/identity/ui/AccountForms";

export const metadata: Metadata = { title: "Hesabım — BAUNTEK Game Jam" };

export default async function AccountPage() {
  const { user } = await requireUser();
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Link href="/panel" className="text-sm font-medium underline underline-offset-4">← Panel</Link>
      <h1 className="mb-8 mt-4 font-pixel text-3xl font-bold">Hesabım</h1>

      <section className="px-card mb-8 p-6">
        <h2 className="mb-1 text-xl font-bold">Profil</h2>
        <p className="mb-5 font-mono text-sm text-muted">{user.email}</p>
        <ProfileForm fullName={user.fullName} phone={user.phone ?? ""} />
      </section>

      <section className="px-card p-6">
        <h2 className="mb-5 text-xl font-bold">Parolayı değiştir</h2>
        <PasswordForm />
      </section>
    </main>
  );
}
