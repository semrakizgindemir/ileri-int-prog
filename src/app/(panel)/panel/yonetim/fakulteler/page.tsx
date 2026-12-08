import type { Metadata } from "next";
import Link from "next/link";
import { PanelTopbar } from "@/components/panel/EventShell";
import { getFormOptions } from "@/modules/applications/service";
import CatalogManager from "@/modules/applications/ui/CatalogManager";
import { requireCan } from "@/modules/identity/context";
import { countUnreadNotifications } from "@/modules/notifications/announcements";

export const metadata: Metadata = { title: "Fakülte ve bölümler — BAUNTEK Game Jam" };

export default async function FacultiesAdminPage() {
  const { user, actor } = await requireCan("catalog.manage");
  const [faculties, unreadCount] = await Promise.all([getFormOptions(), countUnreadNotifications(actor)]);
  return (
    <div className="min-h-screen bg-bg">
      <PanelTopbar userName={user.fullName} workspaceLabel="Sistem Yönetimi" unreadCount={unreadCount} />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <Link href="/panel" className="text-sm font-medium underline underline-offset-4">← Panel</Link>
        <h1 className="mb-6 mt-4 font-pixel text-3xl font-bold">Fakülte ve bölümler</h1>
        <CatalogManager faculties={faculties} />
      </main>
    </div>
  );
}
