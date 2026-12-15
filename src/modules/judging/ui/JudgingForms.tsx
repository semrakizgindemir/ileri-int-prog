"use client";

import Link from "next/link";
import { useState } from "react";
import Field from "@/components/ui/Field";
import { Select, TextArea } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import GamePreviewToggle from "@/modules/submissions/ui/GamePreviewToggle";
import {
  approveJuryEvalAction,
  assignAwardWinnerAction,
  assignJurorAction,
  castVoteAction,
  configureVotingAction,
  createAwardAction,
  lockCriteriaAction,
  publishResultsAction,
  removeJurorAssignmentAction,
  saveJuryDraftAction,
  setCriteriaAction,
} from "../actions";

const btn = "px-btn bg-accent px-4 py-2 text-sm text-on-accent disabled:opacity-60";
const btnSm = "px-btn bg-accent px-3 py-1.5 text-xs text-on-accent disabled:opacity-60";
const btnSec = "px-btn bg-surface px-3 py-1.5 text-xs disabled:opacity-60";

type CritRow = { key: string; label: string; weight: number; minScore: number; maxScore: number };

const DEFAULT_CRITERIA: CritRow[] = [
  { key: "gameplay", label: "Oynanış ve eğlence", weight: 35, minScore: 0, maxScore: 10 },
  { key: "theme", label: "Temaya uyum", weight: 25, minScore: 0, maxScore: 10 },
  { key: "art_audio", label: "Görsel ve ses tasarımı", weight: 20, minScore: 0, maxScore: 10 },
  { key: "polish", label: "Teknik bütünlük ve yaratıcılık", weight: 20, minScore: 0, maxScore: 10 },
];

export function CriteriaBuilderForm({
  eventId,
  initial,
  locked,
}: {
  eventId: string;
  initial: CritRow[];
  locked: boolean;
}) {
  const [rows, setRows] = useState<CritRow[]>(initial.length > 0 ? initial : DEFAULT_CRITERIA);
  const [saveState, onSave, savePending] = useKeepForm(setCriteriaAction);
  const [lockState, onLock, lockPending] = useKeepForm(lockCriteriaAction, {
    confirmMessage: "Kriter seti kilitlendikten sonra değiştirilemez. Devam edilsin mi?",
  });
  const totalWeight = rows.reduce((s, r) => s + (Number.isFinite(r.weight) ? r.weight : 0), 0);

  if (locked) {
    return (
      <div className="space-y-2 text-sm">
        <p className="font-mono text-xs font-bold">Kriter seti kilitli — puanlama başladıktan sonra değiştirilemez.</p>
        <ul className="space-y-1">
          {initial.map((c) => (
            <li key={c.key} className="flex justify-between border-b border-[var(--border)] py-1">
              <span><strong>{c.label}</strong> <span className="font-mono text-xs text-muted">({c.key})</span></span>
              <span className="font-mono">%{c.weight} · {c.minScore}–{c.maxScore} puan</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  function update(i: number, patch: Partial<CritRow>) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSave} className="space-y-3" noValidate>
        <input type="hidden" name="eventId" value={eventId} />
        <input type="hidden" name="criteriaJson" value={JSON.stringify(rows)} />
        <div className="space-y-2">
          {rows.map((r, idx) => (
            <div key={idx} className="grid gap-2 border border-[var(--border)] bg-surface-2 p-2.5 sm:grid-cols-12 items-end text-xs">
              <div className="sm:col-span-3">
                <label className="mb-1 block font-mono">Anahtar</label>
                <input value={r.key} onChange={(e) => update(idx, { key: e.target.value })} className="w-full border border-[var(--border)] bg-surface px-2 py-1 font-mono" />
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1 block">Kriter adı</label>
                <input value={r.label} onChange={(e) => update(idx, { label: e.target.value })} className="w-full border border-[var(--border)] bg-surface px-2 py-1" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block">Ağırlık (%)</label>
                <input type="number" min={1} max={100} value={r.weight} onChange={(e) => update(idx, { weight: Number(e.target.value) })} className="w-full border border-[var(--border)] bg-surface px-2 py-1 font-mono" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block">Üst puan</label>
                <input type="number" min={1} max={100} value={r.maxScore} onChange={(e) => update(idx, { maxScore: Number(e.target.value) })} className="w-full border border-[var(--border)] bg-surface px-2 py-1 font-mono" />
              </div>
              <div className="sm:col-span-1 text-right">
                {rows.length > 1 && (
                  <button type="button" onClick={() => setRows((p) => p.filter((_, i) => i !== idx))} className={btnSec}>Sil</button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <button
            type="button"
            onClick={() => setRows((p) => [...p, { key: `kriter_${p.length + 1}`, label: "Yeni kriter", weight: 10, minScore: 0, maxScore: 10 }])}
            className={btnSec}
          >
            + Kriter ekle
          </button>
          <span className={`font-mono font-bold ${totalWeight === 100 ? "" : "text-danger"}`}>
            Toplam ağırlık: {totalWeight} / 100 {totalWeight === 100 ? "✓" : "(tam 100 olmalı)"}
          </span>
        </div>

        <FormMessage {...saveState} />
        <button type="submit" disabled={savePending || totalWeight !== 100} className={btn}>
          {savePending ? "Kaydediliyor…" : "Kriterleri kaydet"}
        </button>
      </form>

      {initial.length > 0 && (
        <form onSubmit={onLock} className="border-t border-[var(--border)] pt-3 flex flex-wrap items-center gap-3">
          <input type="hidden" name="eventId" value={eventId} />
          <button type="submit" disabled={lockPending} className={btnSec}>
            {lockPending ? "Kilitleniyor…" : "Kriter setini kilitle"}
          </button>
          <span className="text-xs text-muted">İlk jüri puanı girildiğinde de otomatik kilitlenir.</span>
          <FormMessage {...lockState} />
        </form>
      )}
    </div>
  );
}

export function AssignJurorForm({
  eventId,
  jurors,
  games,
}: {
  eventId: string;
  jurors: Array<{ userId: string; fullName: string }>;
  games: Array<{ id: string; title: string; teamName: string }>;
}) {
  const [state, onSubmit, pending] = useKeepForm(assignJurorAction);
  if (jurors.length === 0 || games.length === 0) {
    return <p className="text-sm text-muted">Atama için en az bir jüri üyesi ve kesinleştirilmiş bir oyun gereklidir.</p>;
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Select id="aj-juror" name="jurorId" label="Jüri üyesi" options={jurors.map((j) => [j.userId, j.fullName] as const)} />
      <Select id="aj-game" name="gameId" label="Kesinleşen oyun" options={games.map((g) => [g.id, `${g.title} (${g.teamName})`] as const)} />
      <button type="submit" disabled={pending} className={btnSm}>{pending ? "Atanıyor…" : "Jüri ata"}</button>
      <FormMessage {...state} />
    </form>
  );
}

export function RemoveJurorAssignmentButton({ eventId, assignmentId }: { eventId: string; assignmentId: string }) {
  const [state, onSubmit, pending] = useKeepForm(removeJurorAssignmentAction, {
    confirmMessage: "Bu jüri atamasını kaldırmak istediğine emin misin?",
  });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <button type="submit" disabled={pending} className={btnSec}>
        {pending ? "Kaldırılıyor…" : "Kaldır"}
      </button>
      {state.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}

export function AwardsManagerForms({
  eventId,
  awards,
  games,
}: {
  eventId: string;
  awards: Array<{ id: string; name: string }>;
  games: Array<{ id: string; title: string; teamName: string }>;
}) {
  const [cState, onCreate, cPending] = useKeepForm(createAwardAction, { resetOnOk: true });
  const [wState, onWin, wPending] = useKeepForm(assignAwardWinnerAction, { resetOnOk: true });

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <form onSubmit={onCreate} className="space-y-3" noValidate>
        <h3 className="font-bold">Yeni ödül kategorisi</h3>
        <input type="hidden" name="eventId" value={eventId} />
        <Field id="aw-name" name="name" label="Ödül adı" placeholder="Örn. 1. Lik Ödülü / En İyi Sanat" required />
        <Select
          id="aw-kind"
          name="kind"
          label="Tür"
          defaultValue="overall_rank"
          options={[
            ["overall_rank", "Genel derece"],
            ["special", "Özel ödül"],
            ["public_favorite", "Halkın favorisi"],
            ["criterion", "Kriter en iyisi"],
          ]}
        />
        <FormMessage {...cState} />
        <button type="submit" disabled={cPending} className={btnSm}>{cPending ? "Ekleniyor…" : "Ödül ekle"}</button>
      </form>

      <form onSubmit={onWin} className="space-y-3" noValidate>
        <h3 className="font-bold">Ödül kazananı ata</h3>
        <input type="hidden" name="eventId" value={eventId} />
        {awards.length === 0 || games.length === 0 ? (
          <p className="text-xs text-muted">Önce ödül kategorisi ve kesinleşen oyun olmalıdır.</p>
        ) : (
          <>
            <Select id="aw-id" name="awardId" label="Ödül" options={awards.map((a) => [a.id, a.name] as const)} />
            <Select id="aw-game" name="gameId" label="Kazanan oyun" options={games.map((g) => [g.id, `${g.title} (${g.teamName})`] as const)} />
            <Field id="aw-note" name="note" label="Not (opsiyonel)" />
            <FormMessage {...wState} />
            <button type="submit" disabled={wPending} className={btnSm}>{wPending ? "Kaydediliyor…" : "Kazananı kaydet"}</button>
          </>
        )}
      </form>
    </div>
  );
}

export function VotingAndResultsForm({
  eventId,
  announced,
  defaultAnnounceAt,
  defaultVotingOpensAt,
  defaultVotingClosesAt,
}: {
  eventId: string;
  announced: boolean;
  defaultAnnounceAt?: string;
  defaultVotingOpensAt?: string;
  defaultVotingClosesAt?: string;
}) {
  const [cfgState, onCfg, cfgPending] = useKeepForm(configureVotingAction);
  const [pubState, onPub, pubPending] = useKeepForm(publishResultsAction, {
    confirmMessage: "Sonuçlar tüm kullanıcılara ve herkese açık sayfaya yayınlanacak. Devam edilsin mi?",
  });

  return (
    <div className="space-y-4">
      <form onSubmit={onCfg} className="space-y-3" noValidate>
        <input type="hidden" name="eventId" value={eventId} />
        <div className="grid gap-3 sm:grid-cols-3">
          <Field id="vt-ann" name="announceAt" type="datetime-local" label="Planlı sonuç açıklama" defaultValue={defaultAnnounceAt ?? ""} />
          <Field id="vt-open" name="votingOpensAt" type="datetime-local" label="Halk oylaması başlangıç" defaultValue={defaultVotingOpensAt ?? ""} />
          <Field id="vt-close" name="votingClosesAt" type="datetime-local" label="Halk oylaması bitiş" defaultValue={defaultVotingClosesAt ?? ""} />
        </div>
        <FormMessage {...cfgState} />
        <button type="submit" disabled={cfgPending} className={btnSm}>{cfgPending ? "Kaydediliyor…" : "Takvimi kaydet"}</button>
      </form>

      {!announced && (
        <form onSubmit={onPub} className="border-t border-[var(--border)] pt-3 flex flex-wrap items-center gap-3">
          <input type="hidden" name="eventId" value={eventId} />
          <button type="submit" disabled={pubPending} className={btn}>{pubPending ? "Yayınlanıyor…" : "Sonuçları hemen yayınla"}</button>
          <FormMessage {...pubState} />
        </form>
      )}
    </div>
  );
}

export function JurorEvaluationCard({
  eventId,
  game,
  teamName,
  criteria,
  evaluation,
  previewUrl,
}: {
  eventId: string;
  game: { id: string; slug: string; title: string; status: string; description: string; githubUrl: string | null };
  teamName: string;
  criteria: Array<{ id: string; label: string; weight: number; minScore: number; maxScore: number }>;
  evaluation: { id: string; status: string; feedback: string; scores: Record<string, number> } | null;
  previewUrl?: string | null;
}) {
  const [dState, onDraft, dPending] = useKeepForm(saveJuryDraftAction);
  const [aState, onApprove, aPending] = useKeepForm(approveJuryEvalAction, {
    confirmMessage: "Değerlendirmeyi onayladıktan sonra puanlar kilitlenir ve değiştirilemez. Devam edilsin mi?",
  });
  const isApproved = evaluation?.status === "approved";

  return (
    <article className="px-card p-5 space-y-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold">{game.title}</h3>
          <p className="font-mono text-xs text-muted">Takım: {teamName}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="border-2 border-[var(--border)] bg-surface-2 px-2 py-0.5 font-mono text-xs font-bold">
            {isApproved ? "Onaylandı & Kilitli ✓" : evaluation ? "Taslak kayıtlı" : "Değerlendirme bekliyor"}
          </span>
          {game.status === "published" && (
            <Link href={`/oyun/${game.slug}`} className="px-btn bg-surface px-3 py-1 text-xs">Oyunu oyna ↗</Link>
          )}
          {game.githubUrl && (
            <a href={game.githubUrl} target="_blank" rel="noopener noreferrer" className="px-btn bg-surface px-3 py-1 text-xs">GitHub ↗</a>
          )}
        </div>
      </div>

      <p className="text-muted">{game.description}</p>

      {previewUrl && (
        <GamePreviewToggle title={game.title} previewUrl={previewUrl} label="Oyunu test et / oyna ▶" />
      )}

      {criteria.length === 0 ? (
        <p className="text-muted">Organizatör henüz değerlendirme kriterlerini tanımlamamış.</p>
      ) : isApproved ? (
        <div className="border-t border-[var(--border)] pt-3 space-y-2">
          <div className="grid gap-2 sm:grid-cols-2">
            {criteria.map((c) => (
              <div key={c.id} className="flex justify-between border border-[var(--border)] bg-surface-2 px-3 py-1.5">
                <span>{c.label} (%{c.weight})</span>
                <strong className="font-mono">{evaluation.scores[c.id] ?? "—"} / {c.maxScore}</strong>
              </div>
            ))}
          </div>
          <p className="text-muted"><strong>Geri bildirimin:</strong> {evaluation.feedback}</p>
        </div>
      ) : (
        <div className="border-t border-[var(--border)] pt-3 space-y-3">
          <form onSubmit={onDraft} className="space-y-3" noValidate>
            <input type="hidden" name="eventId" value={eventId} />
            <input type="hidden" name="gameId" value={game.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              {criteria.map((c) => (
                <Field
                  key={c.id}
                  id={`sc-${game.id}-${c.id}`}
                  name={`crit_${c.id}`}
                  type="number"
                  step="0.5"
                  min={c.minScore}
                  max={c.maxScore}
                  defaultValue={evaluation?.scores[c.id] ?? ""}
                  label={`${c.label} (%${c.weight} · ${c.minScore}–${c.maxScore})`}
                  required
                />
              ))}
            </div>
            <TextArea
              id={`fb-${game.id}`}
              name="feedback"
              label="Yazılı geri bildirim (onay için en az 5 karakter zorunlu)"
              defaultValue={evaluation?.feedback ?? ""}
              rows={3}
              required
            />
            <FormMessage {...dState} />
            <button type="submit" disabled={dPending} className={btnSm}>{dPending ? "Kaydediliyor…" : "Taslağı kaydet"}</button>
          </form>

          {evaluation && (
            <form onSubmit={onApprove} className="border-t border-[var(--border)] pt-3 flex flex-wrap items-center gap-3">
              <input type="hidden" name="eventId" value={eventId} />
              <input type="hidden" name="gameId" value={game.id} />
              <button type="submit" disabled={aPending} className={btn}>
                {aPending ? "Onaylanıyor…" : "Değerlendirmeyi onayla ve kilitle"}
              </button>
              <span className="text-xs text-muted">Onaylandıktan sonra puanlar kilitlenir ve değiştirilemez.</span>
              <FormMessage {...aState} />
            </form>
          )}
        </div>
      )}
    </article>
  );
}

export function PublicVoteButton({
  eventId,
  gameId,
  gameSlug,
  votedGameId,
}: {
  eventId: string;
  gameId: string;
  gameSlug?: string;
  votedGameId: string | null;
}) {
  const [state, onSubmit, pending] = useKeepForm(castVoteAction);
  if (votedGameId === gameId) {
    return <span className="border-2 border-[var(--border)] bg-surface-2 px-3 py-1 font-mono text-xs font-bold">Favori oyun ✓</span>;
  }
  if (votedGameId) {
    return <span className="text-xs text-muted">Bu etkinlikte oyunu kullandın.</span>;
  }
  return (
    <form onSubmit={onSubmit} className="inline-flex flex-wrap items-center gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="gameId" value={gameId} />
      {gameSlug && <input type="hidden" name="gameSlug" value={gameSlug} />}
      <button type="submit" disabled={pending} className={btnSm}>{pending ? "Gönderiliyor…" : "Favorim olarak oyla ★"}</button>
      <FormMessage {...state} />
    </form>
  );
}
