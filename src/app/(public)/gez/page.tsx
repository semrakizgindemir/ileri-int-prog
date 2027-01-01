import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { env } from "@/lib/env";
import { ROLES, WHERE } from "@/lib/tour";
import { demoLoginAction } from "@/modules/identity/actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Siteyi gez — BAUNTEK Game Jam", robots: { index: false, follow: false } };

const roleName = (as: string) => ROLES.find((r) => r.as === as)?.who.toLocaleLowerCase("tr-TR");

/** Gösterim kurulumunda: her rolü parolasız dene, şartnamedeki maddenin ekranına tek tıkla git. */
export default function TourPage() {
  if (!env().DEMO_LOGIN) notFound();
  return (
    <main className="page">
      <h1>Siteyi gez</h1>
      <p className="home-lead">Birini seç, panel onun gözünden açılsın. Parola gerekmez. Buradaki kişiler, takımlar ve oyunlar uydurmadır.</p>

      <form action={demoLoginAction}>
        <ol className="tour">
          {ROLES.map((r, i) => (
            <li key={r.as}>
              <button name="git" value={`${r.as}|${r.to}`}>
                <span className="home-year" aria-hidden>{i + 1}</span>
                <span className="tour-who"><b>{r.who}</b><small>{r.does}</small></span>
                <span className="tour-try"><b>Dene</b>{r.tryIt}</span>
                <span className="home-go">Gir</span>
              </button>
            </li>
          ))}
        </ol>

        <section className="mt-20" aria-labelledby="nerede">
          <h2 id="nerede">Ne nerede?</h2>
          <p className="home-lead">Ödev metnindeki 20 madde ve her birinin ekranı. Düğme, gereken rolle girip o ekranı açar.</p>
          <ol className="where">
            {WHERE.map((w, i) => (
              <li key={w.title}>
                <span className="where-no" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
                <b>{w.title}</b>
                <span className="where-go">
                  {w.stops.map((s) => s.as
                    ? <button key={s.label} name="git" value={`${s.as}|${s.to}`}>{s.label}<small>{roleName(s.as)}</small></button>
                    : <Link key={s.label} href={s.to}>{s.label}<small>herkese açık</small></Link>)}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </form>
    </main>
  );
}
