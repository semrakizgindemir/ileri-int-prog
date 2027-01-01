import { Card, PageHeader } from "@/components/panel/ui";
import { requireUser } from "@/modules/identity/context";
import { PasswordForm, ProfileForm } from "@/modules/identity/ui/AccountForms";

/** Profil ve parola. Panel ana sayfasında ve etkinliğin içinde aynıdır. */
export default async function Account() {
  const { user } = await requireUser();
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Hesabım" description="Profil bilgilerin ve parolan." />
      <Card title="Profil" description={user.email}><ProfileForm fullName={user.fullName} phone={user.phone ?? ""} /></Card>
      <Card title="Parolayı değiştir"><PasswordForm /></Card>
    </div>
  );
}
