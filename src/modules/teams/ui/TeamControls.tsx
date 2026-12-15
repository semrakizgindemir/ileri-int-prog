"use client";

import Field from "@/components/ui/Field";
import { Select } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { applyTeamsAction, moveMemberAction, previewTeamsAction, removeMemberAction, renameTeamAction } from "../actions";

const btn = "px-btn bg-accent px-4 py-2 text-sm text-on-accent disabled:opacity-60";
const btnSm = "px-btn bg-accent px-3 py-1.5 text-xs text-on-accent disabled:opacity-60";
const btnDanger = "px-btn bg-surface px-3 py-1.5 text-xs text-danger disabled:opacity-60";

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
    confirmMessage: "Bu taslak dağıtım uygulanacak; mevcut aktif takım üyelikleri geçmişte korunarak güncellenecek. Devam edilsin mi?",
  });
  const drafts = runs.filter((r) => r.status === "draft");

  return (
    <div className="space-y-4">
      <form onSubmit={onPrev} className="flex flex-wrap items-end gap-3" noValidate>
        <input type="hidden" name="eventId" value={eventId} />
        <Field id="team-seed" name="seed" type="number" label="Tohum (opsiyonel)" />
        <button type="submit" disabled={pPending} className={btn}>{pPending ? "Hesaplanıyor…" : "Dengeli taslak oluştur"}</button>
      </form>
      <FormMessage {...pState} />

      {drafts.length > 0 && (
        <div className="space-y-3 border-t border-[var(--border)] pt-3">
          {drafts.map((r) => (
            <div key={r.id} className="border-2 border-[var(--border)] bg-surface-2 p-3 space-y-2 text-sm">
              <form onSubmit={onApply} className="flex flex-wrap items-center justify-between gap-3">
                <input type="hidden" name="eventId" value={eventId} />
                <input type="hidden" name="runId" value={r.id} />
                <span className="font-mono">
                  Taslak (tohum: <strong>{r.seed}</strong>) — {r.result.length} takım
                </span>
                <button type="submit" disabled={aPending} className={btn}>Kesinleştir ve uygula</button>
              </form>
              <details className="text-xs">
                <summary className="cursor-pointer font-medium underline underline-offset-4">
                  Taslak takım ve üye dağılımını önizle ({r.result.reduce((s, t) => s + t.members.length, 0)} kişi)
                </summary>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {r.result.map((team) => (
                    <div key={team.name} className="border border-[var(--border)] bg-surface p-2 space-y-1">
                      <div className="font-bold">{team.name} ({team.members.length})</div>
                      <ul className="space-y-0.5">
                        {team.members.map((m) => (
                          <li key={m.userId}>
                            {memberNames[m.userId] ?? m.userId.slice(0, 8)} —{" "}
                            <span className="font-mono text-muted">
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
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="teamId" value={teamId} />
      <Field id={`rn-${teamId}`} name="name" label="Takım adını değiştir" defaultValue={currentName} required />
      <button type="submit" disabled={pending} className={btnSm}>{pending ? "Kaydediliyor…" : "Adı güncelle"}</button>
      <FormMessage {...state} />
    </form>
  );
}

export function TeamMemberAdminForms({
  eventId,
  teams,
}: {
  eventId: string;
  teams: Array<{ id: string; name: string; members: Array<{ userId: string; fullName: string; roleInTeam: string }> }>;
}) {
  const [mState, onMove, mPending] = useKeepForm(moveMemberAction, { resetOnOk: true });
  const [rState, onRemove, rPending] = useKeepForm(removeMemberAction, {
    resetOnOk: true,
    confirmMessage: "Bu üyeyi takımdan çıkarmak istediğine emin misin? Takım içi erişimi anında düşer.",
  });

  const allMembers = teams.flatMap((t) =>
    t.members.map((m) => ({ value: m.userId, label: `${m.fullName} — ${t.name} (${m.roleInTeam})` })),
  );
  if (allMembers.length === 0) return null;

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <form onSubmit={onMove} className="space-y-3" noValidate>
        <h3 className="font-bold">Üyeyi başka takıma taşı</h3>
        <input type="hidden" name="eventId" value={eventId} />
        <Select id="mv-user" name="userId" label="Aktif üye" options={allMembers.map((m) => [m.value, m.label] as const)} />
        <Select id="mv-team" name="toTeamId" label="Hedef takım" options={teams.map((t) => [t.id, t.name] as const)} />
        <Field id="mv-reason" name="reason" label="Gerekçe (en az 5 karakter)" required />
        <FormMessage {...mState} />
        <button type="submit" disabled={mPending || teams.length < 2} className={btnSm}>{mPending ? "Taşınıyor…" : "Üyeyi taşı"}</button>
      </form>

      <form onSubmit={onRemove} className="space-y-3" noValidate>
        <h3 className="font-bold">Üyeyi takımdan çıkar</h3>
        <input type="hidden" name="eventId" value={eventId} />
        <Select id="rm-user" name="userId" label="Aktif üye" options={allMembers.map((m) => [m.value, m.label] as const)} />
        <Field id="rm-reason" name="reason" label="Gerekçe (en az 5 karakter)" required />
        <FormMessage {...rState} />
        <button type="submit" disabled={rPending} className={btnDanger}>{rPending ? "Çıkarılıyor…" : "Takımdan çıkar"}</button>
      </form>
    </div>
  );
}
