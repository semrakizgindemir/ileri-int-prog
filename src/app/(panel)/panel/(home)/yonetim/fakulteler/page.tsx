import { Building2, Plus } from "lucide-react";
import type { Metadata } from "next";
import { Card, Empty, PageHeader } from "@/components/panel/ui";
import Modal from "@/components/ui/Modal";
import { getFormOptions } from "@/modules/applications/service";
import CatalogList, { NewDepartmentForm, NewFacultyForm } from "@/modules/applications/ui/CatalogManager";
import { requireCan } from "@/modules/identity/context";

export const metadata: Metadata = { title: "Fakülte ve bölümler — BAUNTEK Game Jam" };

export default async function FacultiesAdminPage() {
  await requireCan("catalog.manage");
  const faculties = await getFormOptions();
  return (
    <>
      <PageHeader
        title="Fakülte ve bölümler"
        description="Başvuru formundaki seçim listeleri. Başvurusu olan kayıtlar silinemez."
        actions={
          <>
            <Modal size="sm" trigger={<><Plus aria-hidden />Bölüm</>} title="Yeni bölüm"><NewDepartmentForm faculties={faculties} /></Modal>
            <Modal size="sm" className="btn btn-primary" trigger={<><Plus aria-hidden />Fakülte</>} title="Yeni fakülte"><NewFacultyForm /></Modal>
          </>
        }
      />
      {faculties.length === 0 ? <Card><Empty title="Henüz fakülte yok" icon={<Building2 aria-hidden />}>Önce fakülteyi, sonra bölümlerini ekle.</Empty></Card> : <CatalogList faculties={faculties} />}
    </>
  );
}
