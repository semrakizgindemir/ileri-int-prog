"use client";

import Field from "@/components/ui/Field";
import { Select } from "@/components/ui/FormControls";
import ImageUpload from "@/components/ui/ImageUpload";
import { TextArea } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { applyTeamsAction, moveMemberAction, previewTeamsAction, removeMemberAction, renameTeamAction, updateTeamProfileAction } from "../actions";

const btn = "btn btn-primary";

type DraftMember = { userId: string; category: string };

export default function TeamControls({
  eventId,
  runs,
  memberNames = {},
}: {
  eventId: string;
  runs: Array<{ id: string; seed: number; status: string; result: Array<{ name: string; members: DraftMember[] }> }>;
  memberNames?: Record<string, string>;
}) {
  const [pState, onPrev, pPending] = useKeepForm(previewTeamsAction, { resetOnOk: true });
  const [aState, onApply, aPending] = useKeepForm(applyTeamsAction, {
    confirmMessage: "Taslak uygulanacak. Mevcut takım üyelikleri geçmişte korunur ve yenisiyle değişir.",
    confirmLabel: "Uygula",
  });
  const drafts = runs.filter((r) => r.status === "draft");

  return (
    <div className="space-y-4">
      <form onSubmit={onPrev} className="flex flex-wrap items-end gap-3" noValidate>
        <input type="hidden" name="eventId" value={eventId} />
        <Field id="team-seed" name="seed" type="number" label="Tohum (isteğe bağlı)" placeholder="Rastgele" />
        <button type="submit" disabled={pPending} className={btn}>{pPending ? "Hesaplanıyor…" : "Dengeli taslak oluştur"}</button>
      </form>
      <FormMessage {...pState} />

      {drafts.length > 0 && (
        <div className="space-y-3 border-t border-line pt-4">
          {drafts.map((r) => (
            <div key={r.id} className="space-y-3 border border-line bg-surface-2/50 p-4">
              <form onSubmit={onApply} className="flex flex-wrap items-center justify-between gap-3">
                <input type="hidden" name="eventId" value={eventId} />
                <input type="hidden" name="runId" value={r.id} />
                <span><strong className="font-semibold">{r.result.length} takımlık taslak</strong> <span className="text-muted">tohum {r.seed}</span></span>
                <button type="submit" disabled={aPending} className="btn">Kesinleştir ve uygula</button>
              </form>
              <details className="disclosure">
                <summary>
                  Üye dağılımını göster ({r.result.reduce((s, t) => s + t.members.length, 0)} kişi)
                </summary>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {r.result.map((team) => (
                    <div key={team.name} className="space-y-1 border border-line bg-surface p-3">
                      <div className="font-semibold">{team.name} <span className="font-normal text-muted">{team.members.length} kişi</span></div>
                      <ul className="space-y-0.5">
                        {team.members.map((m) => (
                          <li key={m.userId} className="flex justify-between gap-2">
                            {memberNames[m.userId] ?? m.userId.slice(0, 8)}
                            <span className="text-muted">
                              {m.category === "designer" ? "Tasarımcı" : "Programcı"}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </details>
            </div>
          ))}
          <FormMessage {...aState} />
        </div>
      )}
    </div>
  );
}

export function RenameTeamForm({ eventId, teamId, currentName }: { eventId: string; teamId: string; currentName: string }) {
  const [state, onSubmit, pending] = useKeepForm(renameTeamAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="teamId" value={teamId} />
      <Field id={`rn-${teamId}`} name="name" label="Takım adı" defaultValue={currentName} required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Adı güncelle"}</button>
    </form>
  );
}

type TeamWithMembers = { id: string; name: string; members: Array<{ userId: string; fullName: string; roleInTeam: string }> };
const memberOptions = (teams: TeamWithMembers[]) =>
  teams.flatMap((t) => t.members.map((m) => [m.userId, `${m.fullName} (${t.name})`] as const));

export function MoveMemberForm({ eventId, teams }: { eventId: string; teams: TeamWithMembers[] }) {
  const [state, onSubmit, pending] = useKeepForm(moveMemberAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Select id="mv-user" name="userId" label="Üye" options={memberOptions(teams)} />
      <Select id="mv-team" name="toTeamId" label="Hedef takım" options={teams.map((t) => [t.id, t.name] as const)} />
      <Field id="mv-reason" name="reason" label="Gerekçe (en az 5 karakter)" required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending || teams.length < 2} className={btn}>{pending ? "Taşınıyor…" : "Üyeyi taşı"}</button>
      {teams.length < 2 && <p className="hint">Taşımak için en az iki takım gerekir.</p>}
    </form>
  );
}

export function RemoveMemberForm({ eventId, teams }: { eventId: string; teams: TeamWithMembers[] }) {
  const [state, onSubmit, pending] = useKeepForm(removeMemberAction, {
    resetOnOk: true,
    confirmMessage: "Üye takımdan çıkarılacak ve takım alanına erişimi hemen kapanacak.",
    confirmLabel: "Takımdan çıkar",
    danger: true,
  });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Select id="rm-user" name="userId" label="Üye" options={memberOptions(teams)} />
      <Field id="rm-reason" name="reason" label="Gerekçe (en az 5 karakter)" required minLength={5} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="btn btn-danger">{pending ? "Çıkarılıyor…" : "Takımdan çıkar"}</button>
    </form>
  );
}

export function TeamProfileForm({ eventId, eventSlug, teamId, logoUrl, profile }: { eventId: string; eventSlug: string; teamId: string; logoUrl: string | null; profile: string | null }) {
  const [state, onSubmit, pending] = useKeepForm(updateTeamProfileAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="teamId" value={teamId} />
      <ImageUpload eventSlug={eventSlug} purpose="team" name="logoUrl" label="Takım logosu" initial={logoUrl} />
      <TextArea id="team-profile" name="profile" label="Takım tanıtımı" defaultValue={profile ?? ""} maxLength={500} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Kaydediliyor…" : "Profili kaydet"}</button>
    </form>
  );
}
