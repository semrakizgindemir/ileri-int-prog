import { Download, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { APPLICATION_TONE, STUDENT_TONE } from "@/components/panel/labels";
import { Badge, Card, Empty, PageHeader, Pager, Stat, Table, Tabs, pickTab } from "@/components/panel/ui";
import { CATEGORY_LABELS, STATUS_LABELS, STUDENT_STATUS_LABELS } from "@/modules/applications/labels";
import { pageNumber, paginate } from "@/lib/paginate";
import { getFormOptions } from "@/modules/applications/service";
import { getEventBySlug, getSetting } from "@/modules/events/service";
import { requireCan } from "@/modules/identity/context";
import { listApplicationsForReview, listCriteria } from "@/modules/selection/service";
import FilterForm from "@/components/ui/FilterForm";
import { AutoAssignButton, CriteriaManager } from "@/modules/selection/ui/SelectionControls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Başvurular ve seçim — BAUNTEK Game Jam" };

export default async function EventApplicationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const { actor } = await requireCan("application.review", { eventId: event.id });

  const [criteria, allItems, items, faculties, quotaProg, quotaDes] = await Promise.all([
    listCriteria(actor, event.id),
    listApplicationsForReview(actor, event.id),
    listApplicationsForReview(actor, event.id, {
      category: sp.category,
      status: sp.status,
      studentStatus: sp.studentStatus,
      facultyId: sp.facultyId,
      grade: sp.grade,
      q: sp.q,
    }),
    getFormOptions(),
    getSetting(event.id, "quota.programmer"),
    getSetting(event.id, "quota.designer"),
  ]);

  // Seçim ön kontrol özeti (aktif başvurular üzerinden)
  const active = allItems.filter((a) => a.status !== "withdrawn");
  const pendingTranscript = active.filter((a) => a.studentStatus === "pending").length;
  const progCount = active.filter((a) => a.category === "programmer").length;
  const desCount = active.filter((a) => a.category === "designer").length;
  const gradeBuckets = [
    ["Hazırlık ve 1. sınıf", active.filter((a) => a.grade <= 1).length],
    ["2. sınıf", active.filter((a) => a.grade === 2).length],
    ["3. sınıf", active.filter((a) => a.grade === 3).length],
    ["4. sınıf", active.filter((a) => a.grade === 4).length],
    ["5. sınıf ve üzeri", active.filter((a) => a.grade >= 5).length],
  ] as const;

  const { rows: pageItems, page, pages } = paginate(items, pageNumber(sp.sayfa));
  const base = `/panel/etkinlik/${event.slug}/basvurular`;
  const tab = pickTab(sp.sekme, ["adaylar", "kriterler"]);
  /** Doğrulama süzgecini değiştirir, diğer süzgeçleri korur. */
  const filterHref = (studentStatus: string) => {
    const next = new URLSearchParams(Object.entries({ ...sp, studentStatus, sekme: undefined, sayfa: undefined }).filter((e): e is [string, string] => !!e[1]));
    return next.size ? `${base}?${next}` : base;
  };
  const filtered = [sp.q, sp.category, sp.status, sp.studentStatus, sp.grade, sp.facultyId].some(Boolean);

  return (
    <>
      <PageHeader
        title="Başvurular"
        description="Transkriptleri incele, adayları puanla, asil ve yedekleri belirle."
        actions={
          <>
            <a href={`/api/events/${event.slug}/selection/export`} className="btn"><Download aria-hidden />CSV indir</a>
            <AutoAssignButton eventId={event.id} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Aktif başvuru" value={active.length} sub={`toplam ${allItems.length}`} />
        <Stat label="Transkript bekleyen" value={pendingTranscript} tone={pendingTranscript > 0 ? "warn" : undefined} href={`${base}?studentStatus=pending`} />
        <Stat label="Programcı" value={progCount} sub={`kontenjan ${quotaProg}`} href={`${base}?category=programmer`} />
        <Stat label="Tasarımcı" value={desCount} sub={`kontenjan ${quotaDes}`} href={`${base}?category=designer`} />
      </div>

      <Tabs label="Başvuru bölümleri" base={base} active={tab} items={[{ key: "adaylar", label: "Adaylar" }, { key: "kriterler", label: "Değerlendirme kriterleri", count: criteria.length }]} />

      {tab === "kriterler" && (
        <Card title="Değerlendirme kriterleri" description="Değerlendiriciler her adayı bu kriterlerle puanlar."><CriteriaManager eventId={event.id} criteria={criteria} /></Card>
      )}

      {tab === "adaylar" && (
        <Card flush>
          <nav aria-label="Öğrenci doğrulama durumu" className="flex flex-wrap gap-2 border-b-2 border-line py-3">
            {([["", "Tümü", allItems.length], ["pending", "Bekleyen", allItems.filter((a) => a.studentStatus === "pending").length], ["verified", "Doğrulanan", allItems.filter((a) => a.studentStatus === "verified").length], ["rejected", "Reddedilen", allItems.filter((a) => a.studentStatus === "rejected").length]] as const).map(([value, label, n]) => (
              <Link key={label} href={filterHref(value)} scroll={false} aria-current={(sp.studentStatus ?? "") === value ? "true" : undefined} className="seg">
                {label}<span className="font-mono text-[0.9375rem]">{n}</span>
              </Link>
            ))}
          </nav>
          <FilterForm className="flex flex-wrap items-center gap-2 border-b-2 border-line py-3">
            {sp.studentStatus && <input type="hidden" name="studentStatus" value={sp.studentStatus} />}
            <input name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Ad, numara veya e-posta" aria-label="Aday ara" className="input input-sm min-w-40 flex-1" />
            <select name="category" defaultValue={sp.category ?? ""} aria-label="Kategori" className="input input-sm">
              <option value="">Tüm kategoriler</option>
              <option value="programmer">Programcı</option>
              <option value="designer">Tasarımcı</option>
            </select>
            <select name="status" defaultValue={sp.status ?? ""} aria-label="Karar" className="input input-sm">
              <option value="">Tüm kararlar</option>
              <option value="submitted">Alındı</option>
              <option value="accepted">Asil</option>
              <option value="waitlisted">Yedek</option>
              <option value="rejected">Ret</option>
              <option value="withdrawn">Geri çekildi</option>
            </select>
            <select name="grade" defaultValue={sp.grade ?? ""} aria-label="Sınıf" className="input input-sm">
              <option value="">Tüm sınıflar</option>
              <option value="0">Hazırlık</option>
              {[1, 2, 3, 4, 5, 6].map((g) => <option key={g} value={g}>{g}. sınıf</option>)}
            </select>
            <select name="facultyId" defaultValue={sp.facultyId ?? ""} aria-label="Fakülte" className="input input-sm max-w-52">
              <option value="">Tüm fakülteler</option>
              {faculties.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <button type="submit" className="btn btn-sm"><Search aria-hidden />Filtrele</button>
            {filtered && <Link href={base} className="btn btn-ghost btn-sm">Temizle</Link>}
          </FilterForm>
          <p className="flex flex-wrap gap-x-4 gap-y-1 border-b border-line py-2.5 hint">
            <span className="font-medium text-fg">{items.length} aday</span>
            {gradeBuckets.map(([label, n]) => <span key={label}>{label}: {n}</span>)}
          </p>
          {items.length === 0 ? <Empty title="Aday bulunamadı">{filtered ? "Filtreleri değiştirmeyi dene." : "Başvurular geldikçe burada listelenir."}</Empty> : (
            <Table caption="Aday listesi">
              <thead><tr><th scope="col">Aday</th><th scope="col">Kategori</th><th scope="col">Sınıf</th><th scope="col" className="num">GNO</th><th scope="col">Öğrenci</th><th scope="col" className="num">Puan</th><th scope="col">Karar</th><th scope="col"><span className="sr-only">İşlem</span></th></tr></thead>
              <tbody>
                {pageItems.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <Link href={`${base}/${a.id}`} className="font-medium hover:underline">{a.fullName}</Link>
                      <div className="hint">{a.studentNo} · {a.departmentName}</div>
                      {a.hasPreviousRejection && <div className="text-[0.9375rem] text-accent">Önceki ret önceliği</div>}
                    </td>
                    <td>{CATEGORY_LABELS[a.category as keyof typeof CATEGORY_LABELS] ?? a.category}</td>
                    <td className="whitespace-nowrap">{a.grade === 0 ? "Hazırlık" : `${a.grade}. sınıf`}</td>
                    <td className="num">{a.gpa}</td>
                    <td><Badge tone={STUDENT_TONE[a.studentStatus]}>{STUDENT_STATUS_LABELS[a.studentStatus] ?? a.studentStatus}</Badge></td>
                    <td className="num font-medium">{a.score.finalScore.toFixed(1)}</td>
                    <td>
                      <Badge tone={APPLICATION_TONE[a.status]}>{STATUS_LABELS[a.status] ?? a.status}{a.decision?.rankOrder ? ` #${a.decision.rankOrder}` : ""}</Badge>
                      {a.decision?.isManual && <div className="mt-0.5 hint">Elle karar</div>}
                    </td>
                    <td className="text-right"><Link href={`${base}/${a.id}`} className="btn btn-sm">İncele</Link></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <Pager page={page} hasNext={page < pages} info={`Sayfa ${page} / ${pages}`} href={(n) => `${base}?${new URLSearchParams(Object.entries({ ...sp, sayfa: String(n) }).filter((e): e is [string, string] => !!e[1]))}`} />
        </Card>
      )}
    </>
  );
}
