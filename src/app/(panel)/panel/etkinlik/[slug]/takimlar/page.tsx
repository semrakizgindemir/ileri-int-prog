import { ArrowLeftRight, ArrowRight, History, Pencil, UserMinus, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, Empty, PageHeader, Table, Tabs, dateTime, pickTab, paged } from "@/components/panel/ui";
import LongText from "@/components/ui/LongText";
import Modal from "@/components/ui/Modal";
import { formatDateTR } from "@/lib/datetime";
import { CATEGORY_LABELS } from "@/modules/applications/labels";
import { listTeamCreativeInputs } from "@/modules/creative/service";
import { getEventBySlug } from "@/modules/events/service";
import { can } from "@/modules/identity/authorization";
import { requireCan } from "@/modules/identity/context";
import { listEventMembers } from "@/modules/identity/service";
import { getMyActiveTeam, listEventTeams, listFormationRuns, listTeamChanges } from "@/modules/teams/service";
import TeamControls, { MoveMemberForm, RemoveMemberForm, RenameTeamForm, TeamProfileForm } from "@/modules/teams/ui/TeamControls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Takımlar — BAUNTEK Game Jam" };

const CHANGE_LABEL: Record<string, string> = {
  created: "Dağıtım uygulandı",
  moved: "Üye taşındı",
  removed: "Üye çıkarıldı",
};

export default async function EventTeamsPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  // Rol izolasyonu: jüri ve eğitmen takımlar sayfasına giremez (404).
  const { actor } = await requireCan("team.access", { eventId: event.id });
  const isManager = can(actor, "team.manage", { eventId: event.id });

  const [teams, runs, mine, members, changes] = await Promise.all([
    listEventTeams(actor, event.id),
    isManager ? listFormationRuns(actor, event.id) : Promise.resolve([]),
    getMyActiveTeam(actor, event.id),
    isManager ? listEventMembers(actor, event.id) : Promise.resolve([]),
    isManager ? listTeamChanges(actor, event.id) : Promise.resolve([]),
  ]);

  const teamCreatives = mine ? await listTeamCreativeInputs(actor, event.id, mine.team.id) : [];
  const memberNames = Object.fromEntries(members.map((m) => [m.userId, m.fullName]));

  const tab = pickTab(sp.sekme, ["takimlar", "dagitim", "gecmis"]);
  const roleName = (r: string) => CATEGORY_LABELS[r as keyof typeof CATEGORY_LABELS] ?? r;

  const base = `/panel/etkinlik/${slug}/takimlar`, shownTeams = paged(teams, sp, base, 12), history = paged(changes, sp, base);
  const teamGrid = (
    <>
    <div className="grid gap-x-12 gap-y-9 sm:grid-cols-2 xl:grid-cols-3">
      {shownTeams.rows.map((t) => (
        <Card key={t.id} title={t.name} actions={<span className="hint">{t.members.length} kişi</span>}>
          {(t.logoUrl || t.profile) && (
            <div className="mb-3 flex items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- yüklenen görsel yetkili uçtan gelir */}
              {t.logoUrl && <img src={t.logoUrl} alt={`${t.name} logosu`} className="size-12 border border-line object-cover" />}
              {t.profile && <LongText className="text-muted">{t.profile}</LongText>}
            </div>
          )}
          <ul className="space-y-2">
            {t.members.map((m) => <li key={m.userId} className="flex justify-between gap-3"><span>{m.fullName}</span><span className="text-muted">{roleName(m.roleInTeam)}</span></li>)}
          </ul>
        </Card>
      ))}
    </div>
    {shownTeams.pager}
    </>
  );

  if (!isManager) {
    return (
      <>
        <PageHeader
          title="Takımım"
          description={mine ? `${mine.team.name}, ${mine.members.length} kişi` : undefined}
          actions={mine && (
            <>
              <Modal size="sm" trigger="Takım profili" title="Takım profili"><TeamProfileForm eventId={event.id} eventSlug={event.slug} teamId={mine.team.id} logoUrl={mine.team.logoUrl} profile={mine.team.profile} /></Modal>
              <Modal size="sm" trigger={<><Pencil aria-hidden />Takım adını değiştir</>} title="Takım adını değiştir"><RenameTeamForm eventId={event.id} teamId={mine.team.id} currentName={mine.team.name} /></Modal>
            </>
          )}
        />
        {!mine ? <Card><Empty title="Henüz bir takımda değilsin" icon={<UsersRound aria-hidden />}>Takımlar kesinleştiğinde takım arkadaşların ve ortak girdileriniz burada görünür.</Empty></Card> : (
          <>
            <Card title="Üyeler" flush>
              <ul className="divide-y divide-line">
                {mine.members.map((m) => <li key={m.member.id} className="flex justify-between gap-3 py-3"><span className="font-medium">{m.fullName}</span><span className="text-muted">{roleName(m.member.roleInTeam)}</span></li>)}
              </ul>
            </Card>
            {teamCreatives.length > 0 && (
              <section className="space-y-3">
                <h2 className="card-title">Yaratıcı girdilerimiz</h2>
                <div className="grid gap-x-12 gap-y-9 sm:grid-cols-2">
                  {teamCreatives.map((ci) => (
                    <Card key={ci.id} title={ci.fullName}>
                      <p>{ci.concepts.join(", ")}</p>
                      <p className="mt-1 text-muted">{ci.sentence}</p>
                      <ul className="mt-3 flex flex-wrap gap-3">
                        {ci.colors.map((hex, i) => <li key={`${ci.id}-${i}`} className="flex items-center gap-2 hint"><span aria-hidden className="size-4 rounded border border-line" style={{ backgroundColor: hex }} />{hex}</li>)}
                      </ul>
                    </Card>
                  ))}
                </div>
              </section>
            )}
            {teams.length > 0 && <section className="space-y-3"><h2 className="card-title">Tüm takımlar</h2>{teamGrid}</section>}
          </>
        )}
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Takımlar"
        description="Dengeli dağıtım taslağı oluştur, kesinleştir, gerekirse üyeleri elle düzenle."
        actions={teams.length > 0 && (
          <>
            <Modal trigger={<><UserMinus aria-hidden />Üye çıkar</>} title="Üyeyi takımdan çıkar"><RemoveMemberForm eventId={event.id} teams={teams} /></Modal>
            <Modal trigger={<><ArrowLeftRight aria-hidden />Üye taşı</>} title="Üyeyi başka takıma taşı"><MoveMemberForm eventId={event.id} teams={teams} /></Modal>
          </>
        )}
      />
      <Tabs label="Takım bölümleri" base={base} active={tab} items={[{ key: "takimlar", label: "Takımlar", count: teams.length }, { key: "dagitim", label: "Dağıtım" }, { key: "gecmis", label: "Değişiklik geçmişi" }]} />
      {tab === "takimlar" && (teams.length > 0 ? teamGrid : (
        <Card><Empty title="Henüz takım yok" icon={<UsersRound aria-hidden />} action={<Link href={`${base}?sekme=dagitim`} className="btn btn-primary">Dağıtıma git</Link>}>Önce dengeli bir dağıtım taslağı oluştur, sonra uygula.</Empty></Card>
      ))}
      {tab === "dagitim" && <Card title="Dengeli dağıtım" description="Aynı tohum her zaman aynı dağıtımı üretir. Taslak uygulanana kadar takımlar değişmez."><TeamControls eventId={event.id} runs={runs} memberNames={memberNames} /></Card>}
      {tab === "gecmis" && (
        <Card title="Değişiklik geçmişi" flush>
          {changes.length === 0 ? <Empty title="Henüz değişiklik yok" icon={<History aria-hidden />}>Dağıtım, taşıma ve çıkarma işlemleri gerekçesiyle burada kalır.</Empty> : (
            <Table caption="Takım değişiklikleri">
              <thead><tr><th scope="col">Zaman</th><th scope="col">İşlem</th><th scope="col">Üye</th><th scope="col">Gerekçe</th><th scope="col">Yapan</th></tr></thead>
              <tbody>
                {history.rows.map((c) => (
                  <tr key={c.id}>
                    <td className="whitespace-nowrap text-muted">{formatDateTR(c.at, dateTime)}</td>
                    <td className="font-medium">{CHANGE_LABEL[c.type] ?? c.type}</td>
                    <td>{c.userName ?? <span className="text-muted">Tüm etkinlik</span>}{c.userName && (c.fromTeamName || c.toTeamName) && <div className="hint">{c.fromTeamName ?? "—"}<ArrowRight role="img" aria-label="yeni yeri:" className="mx-1 inline size-4" />{c.toTeamName ?? "takım dışı"}</div>}</td>
                    <td className="text-muted">{c.reason}</td>
                    <td>{c.byUserName}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          {history.pager}
        </Card>
      )}
    </>
  );
}
