import Link from "next/link";
import SceneStrip from "@/components/panel/SceneStrip";
import PixelMark from "@/components/ui/PixelMark";
import type { Actor } from "@/modules/identity/authorization";
import { listMyJuryAssignmentsDetailed } from "@/modules/judging/service";
import { Lead, PhaseStrip, type Clock } from "./Lead";

/** Jüri: her bayrak bir oyun, puanı onaylanan oyununki yanar. */
export default async function Juror({ actor, event, base, phase, clock, announced }: {
  actor: Actor; event: { id: string; slug: string }; base: string; phase: number; clock: Clock; announced: boolean;
}) {
  const { assignments } = await listMyJuryAssignmentsDetailed(actor, event.id);
  const done = (a: (typeof assignments)[number]) => a.evaluation?.status === "approved";
  const list = [...assignments].sort((a, b) => Number(done(b)) - Number(done(a))), left = list.filter((a) => !done(a));
  return (
    <>
      <Lead
        title={left[0] ? `Sırada ${left[0].game.title}` : list.length > 0 ? "Bütün oyunları puanladın" : "Henüz oyun atanmadı"}
        note={left[0] ? `Oyna, kriterleri puanla, onayla. ${left.length} oyun kaldı.` : list.length > 0 ? "Teşekkürler, puanların onaylandı." : "Organizatör oyun atayınca burada görünür."}
        clock={clock}
      >
        {list.length > 0
          ? <SceneStrip weather={left.length > 0 ? 4 : 5} flags={list.map((a) => ({ label: a.game.title, on: done(a) }))} label={`${list.length} oyundan ${list.length - left.length} tanesi puanlandı. Her bayrak bir oyun.`} />
          : <PhaseStrip phase={phase} />}
      </Lead>
      {list.length > 0 && (
        <section aria-labelledby="oyunlarim">
          <h2 id="oyunlarim" className="card-title">Oyunların</h2>
          <ul>{list.map((a) => (
            <li key={a.game.id}><Link href={`${base}/juri`} className="job"><PixelMark name={a.game.slug} className="size-11" /><span>{a.game.title}</span><small>{done(a) ? "Onaylandı" : a.evaluation ? "Taslak kaldı" : "Puan bekliyor"}</small></Link></li>
          ))}</ul>
        </section>
      )}
      <div className="flex flex-wrap gap-3">
        {left.length > 0 && <Link href={`${base}/juri`} className="btn btn-primary">Puanlamaya geç</Link>}
        {/* Sonuç sayfası yalnızca açıklandıktan sonra vardır; önce bağlantı verilirse 404 açılırdı. */}
        {announced && <Link href={`/etkinlik/${event.slug}/sonuclar`} className="btn">Sonuçları gör</Link>}
      </div>
    </>
  );
}
