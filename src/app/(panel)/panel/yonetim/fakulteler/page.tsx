import type { Metadata } from "next";
import Link from "next/link";
import { getFormOptions } from "@/modules/applications/service";
import CatalogManager from "@/modules/applications/ui/CatalogManager";
import { requireCan } from "@/modules/identity/context";

export const metadata: Metadata = { title: "Fakülte ve bölümler — BAUNTEK Game Jam" };

export default async function FacultiesAdminPage() {
  await requireCan("catalog.manage");
  const faculties = await getFormOptions();
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/panel" className="text-sm font-medium underline underline-offset-4">← Panel</Link>
      <h1 className="mb-6 mt-4 font-pixel text-3xl font-bold">Fakülte ve bölümler</h1>
      <CatalogManager faculties={faculties} />
    </main>
  );
}
