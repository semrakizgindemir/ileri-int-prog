import type { Metadata } from "next";
import Link from "next/link";
import { listShowcase } from "@/modules/events/content-service";
import { SHOWCASE_LABELS } from "@/modules/events/labels";
import { SHOWCASE_KINDS } from "@/modules/events/schema";
import { NewShowcaseForm, ShowcaseItemEditor } from "@/modules/events/ui/ContentForms";
import SettingsNav from "@/modules/events/ui/SettingsNav";
import { loadManaged } from "../_load";

export const metadata: Metadata = { title: "Etkinlik vitrini — BAUNTEK Game Jam" };

export default async function ShowcasePage({ params }: { params: Promise<{ slug: string }> }) {
  const { actor, event: e } = await loadManaged((await params).slug);
  const items = await listShowcase(actor, e.id);
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <Link href={`/panel/etkinlik/${e.slug}`} className="text-sm font-medium underline underline-offset-4">← {e.name}</Link>
      <h1 className="mb-2 mt-4 font-pixel text-3xl font-bold">Vitrin</h1>
      <p className="mb-6 text-muted">Etkinlik sayfasında herkese açık gösterilen içerik. Buraya yazılanlar kullanıcı hesaplarına veya yetkilere bağlı değildir.</p>
      <SettingsNav slug={e.slug} active="vitrin" />
      <div className="space-y-8">
        {SHOWCASE_KINDS.map((kind) => (
          <section key={kind} className="px-card p-6" aria-labelledby={`h-${kind}`}>
            <h2 id={`h-${kind}`} className="mb-4 text-xl font-bold">{SHOWCASE_LABELS[kind].plural}</h2>
            <div className="mb-6 space-y-3">
              {items.filter((i) => i.kind === kind).map((i) => (
                <ShowcaseItemEditor key={i.id} v={{ id: i.id, kind, title: i.title, body: i.body ?? "", url: i.url ?? "", imageUrl: i.imageUrl ?? "", sortOrder: i.sortOrder, isVisible: i.isVisible }} />
              ))}
              {!items.some((i) => i.kind === kind) && <p className="text-muted">Henüz kayıt yok.</p>}
            </div>
            <h3 className="mb-3 font-semibold">Yeni ekle</h3>
            <NewShowcaseForm eventId={e.id} kind={kind} />
          </section>
        ))}
      </div>
    </main>
  );
}
