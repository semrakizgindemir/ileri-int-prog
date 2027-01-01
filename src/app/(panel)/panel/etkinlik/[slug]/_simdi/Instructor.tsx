import Link from "next/link";
import SceneStrip from "@/components/panel/SceneStrip";
import { Facts, dateTime } from "@/components/panel/ui";
import { formatDateTR } from "@/lib/datetime";
import { formatTL } from "@/lib/money";
import type { Actor } from "@/modules/identity/authorization";
import { listEventSupportRequests } from "@/modules/jam/service";
import { listMyPayroll } from "@/modules/payroll/service";
import { listTrainingSessions } from "@/modules/training/service";
import { Lead, PhaseStrip, type Clock } from "./Lead";

/** Eğitmen: her bayrak bir oturum, biten oturumunki yanar. */
export default async function Instructor({ actor, event, base, phase, clock, now }: {
  actor: Actor; event: { id: string }; base: string; phase: number; clock: Clock; now: Date;
}) {
  const [all, payroll, support] = await Promise.all([listTrainingSessions(actor, event.id), listMyPayroll(actor, event.id), listEventSupportRequests(actor, event.id)]);
  const sessions = [...all].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime()), past = sessions.filter((s) => s.endsAt < now).length;
  const next = sessions[past], open = support.filter((s) => s.status === "open");
  return (
    <>
      <Lead
        title={open.length > 0 ? `${open.length} destek talebi yanıt bekliyor` : next ? next.title : "Yaklaşan oturum yok"}
        note={open[0] ? `Son talep: ${open[0].subject}` : next ? `${formatDateTR(next.startsAt, dateTime)}${next.location ? `, ${next.location}` : ""}` : sessions.length > 0 ? "Bütün oturumlar tamamlandı." : "Oturum eklenince burada görünür."}
        clock={next && next.startsAt > now ? { at: next.startsAt, label: "oturuma kalan" } : clock}
      >
        {sessions.length > 0
          ? <SceneStrip weather={past === sessions.length ? 5 : 2} flags={sessions.map((s, i) => ({ label: s.title, on: i < past }))} label={`${sessions.length} oturumdan ${past} tanesi bitti. Her bayrak bir oturum.`} />
          : <PhaseStrip phase={phase} />}
      </Lead>
      <div className="split">
        <section aria-labelledby="talepler">
          <h2 id="talepler" className="card-title">Yanıt bekleyen talepler</h2>
          {open.length === 0 ? <p className="py-3 text-muted">Açık talep yok.</p> : (
            <ul>{open.map((s) => <li key={s.id}><Link href={`${base}/jam`} className="job"><span>{s.subject}</span><small>Yanıtla</small></Link></li>)}</ul>
          )}
          <div className="mt-6 flex flex-wrap gap-3">{sessions.length > 0 && <Link href={`${base}/yoklama`} className="btn">QR yoklama başlat</Link>}<Link href={`${base}/egitim`} className="btn">Oturumları aç</Link></div>
        </section>
        <section aria-labelledby="hakedis">
          <h2 id="hakedis" className="card-title">Hakedişim</h2>
          <div className="mt-3"><Facts items={[["Net tutar", formatTL(payroll.reduce((s, x) => s + x.netAmount, 0))], ["Kayıt", payroll.length]]} /></div>
          <Link href={`${base}/ucretler`} className="link hit mt-4 inline-block">Ayrıntıyı aç</Link>
        </section>
      </div>
    </>
  );
}
