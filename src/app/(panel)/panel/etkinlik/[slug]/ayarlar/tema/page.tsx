import type { Metadata } from "next";
import { Card, PageHeader, dateTimeLong } from "@/components/panel/ui";
import ActionForm from "@/components/ui/ActionForm";
import ConfirmButton from "@/components/ui/ConfirmButton";
import { formatDateTR } from "@/lib/datetime";
import { restoreThemeAction } from "@/modules/events/actions";
import { getTheme, listThemeHistory } from "@/modules/events/service";
import { ThemeForm } from "@/modules/events/ui/EventForms";
import SettingsNav from "@/modules/events/ui/SettingsNav";
import { loadManaged } from "../_load";

export const metadata: Metadata = { title: "Etkinlik teması — BAUNTEK Game Jam" };

export default async function ThemePage({ params }: { params: Promise<{ slug: string }> }) {
  const { actor, event: e } = await loadManaged((await params).slug);
  const [theme, history] = await Promise.all([getTheme(e.id), listThemeHistory(actor, e.id)]);
  return (
    <>
      <PageHeader title="Etkinlik ayarları" description="Etkinlik sitesinin renkleri, yazı tipi ve düzeni." />
      <SettingsNav slug={e.slug} active="tema" />
      <Card title="Tema"><ThemeForm eventId={e.id} v={theme} /></Card>
      <Card title="Tema geçmişi" description="Geri yüklemek eski değerleri yeni bir sürüm olarak uygular." flush={history.length > 0}>
        {history.length === 0 ? <p className="text-muted">Henüz kaydedilmiş tema yok, varsayılan tema kullanılıyor.</p> : (
          <ul className="divide-y divide-line">
            {history.map((h, i) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-medium">{formatDateTR(h.createdAt, dateTimeLong)}{i === 0 && <strong className="ml-2 font-medium text-ok">(güncel)</strong>}</div>
                  <div className="hint">{h.palette} · {h.font} · {h.homeLayout}</div>
                </div>
                {i > 0 && (
                  <ActionForm action={restoreThemeAction}>
                    <input type="hidden" name="eventId" value={e.id} />
                    <input type="hidden" name="versionId" value={h.id} />
                    <ConfirmButton className="btn btn-sm" danger={false} message="Bu sürüm etkinlik sitesine hemen uygulanır." confirmLabel="Uygula">Geri yükle</ConfirmButton>
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
