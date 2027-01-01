"use client";

import { ExternalLink, Lock, Plus, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/panel/ui";
import { AWARD_KIND } from "../labels";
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

const btn = "btn btn-primary";
const btnSm = "btn btn-primary btn-sm";
const btnSec = "btn btn-sm";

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
    confirmMessage: "Kriter seti kilitlendikten sonra değiştirilemez.",
    confirmLabel: "Kilitle",
  });
  const totalWeight = rows.reduce((s, r) => s + (Number.isFinite(r.weight) ? r.weight : 0), 0);

  if (locked) {
    return (
      <div className="space-y-4">
        <p className="notice"><Lock aria-hidden /><span>Kriter seti kilitli. Puanlama başladıktan sonra değiştirilemez.</span></p>
        <ul className="divide-y divide-line">
          {initial.map((c) => (
            <li key={c.key} className="flex items-center justify-between gap-3 py-2.5">
              <span className="font-medium">{c.label}</span>
              <span className="text-muted tabular-nums">%{c.weight} · {c.minScore}–{c.maxScore} puan</span>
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
            <div key={idx} className="grid grid-cols-2 items-end gap-2 border border-line bg-surface-2/50 p-3 sm:grid-cols-[1fr_9rem_6rem_6rem_auto]">
              <label className="col-span-2 sm:col-span-1"><span className="label-text">Kriter adı</span>
                <input value={r.label} onChange={(e) => update(idx, { label: e.target.value })} className="input" />
              </label>
              <label className="col-span-2 sm:col-span-1"><span className="label-text">Anahtar</span>
                <input value={r.key} onChange={(e) => update(idx, { key: e.target.value })} className="input" />
              </label>
              <label><span className="label-text">Ağırlık (%)</span>
                <input type="number" min={1} max={100} value={r.weight} onChange={(e) => update(idx, { weight: Number(e.target.value) })} className="input" />
              </label>
              <label><span className="label-text">Üst puan</span>
                <input type="number" min={1} max={100} value={r.maxScore} onChange={(e) => update(idx, { maxScore: Number(e.target.value) })} className="input" />
              </label>
              <button type="button" disabled={rows.length === 1} onClick={() => setRows((p) => p.filter((_, i) => i !== idx))} className="btn btn-ghost btn-icon" aria-label={`${r.label} kriterini sil`}><Trash2 aria-hidden /></button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setRows((p) => [...p, { key: `kriter_${p.length + 1}`, label: "Yeni kriter", weight: 10, minScore: 0, maxScore: 10 }])}
            className={btnSec}
          >
            <Plus aria-hidden />Kriter ekle
          </button>
          <Badge tone={totalWeight === 100 ? "ok" : "danger"}>Toplam ağırlık {totalWeight}/100</Badge>
        </div>

        <FormMessage {...saveState} />
        <button type="submit" disabled={savePending || totalWeight !== 100} className={btn}>
          {savePending ? "Kaydediliyor…" : "Kriterleri kaydet"}
        </button>
      </form>

      {initial.length > 0 && (
        <form onSubmit={onLock} className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <input type="hidden" name="eventId" value={eventId} />
          <button type="submit" disabled={lockPending} className={btnSec}>
            {lockPending ? "Kilitleniyor…" : "Kriter setini kilitle"}
          </button>
          <span className="hint">İlk jüri puanı girildiğinde de otomatik kilitlenir.</span>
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
    return <p className="text-muted">Atama için en az bir jüri üyesi ve kesinleştirilmiş bir oyun gereklidir.</p>;
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Select id="aj-juror" name="jurorId" label="Jüri üyesi" options={jurors.map((j) => [j.userId, j.fullName] as const)} />
      <Select id="aj-game" name="gameId" label="Kesinleşen oyun" options={games.map((g) => [g.id, `${g.title} (${g.teamName})`] as const)} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Atanıyor…" : "Jüri ata"}</button>
    </form>
  );
}

export function RemoveJurorAssignmentButton({ eventId, assignmentId }: { eventId: string; assignmentId: string }) {
  const [state, onSubmit, pending] = useKeepForm(removeJurorAssignmentAction, {
    confirmMessage: "Bu jüri ataması kaldırılacak.",
    confirmLabel: "Atamayı kaldır",
    danger: true,
    toast: true,
  });
  return (
    <form onSubmit={onSubmit} className="inline-flex items-center gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <button type="submit" disabled={pending} className="btn btn-ghost btn-sm">
        {pending ? "Kaldırılıyor…" : "Kaldır"}
      </button>
      {state.error && <span className="text-[0.9375rem] text-danger">{state.error}</span>}
    </form>
  );
}

export function CreateAwardForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(createAwardAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Field id="aw-name" name="name" label="Ödül adı" placeholder="Örn. Birincilik ödülü, En iyi sanat" required />
      <Select
        id="aw-kind"
        name="kind"
        label="Tür"
        defaultValue="overall_rank"
        options={Object.entries(AWARD_KIND)}
      />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Ekleniyor…" : "Ödül ekle"}</button>
    </form>
  );
}

export function AssignWinnerForm({
  eventId,
  awards,
  games,
}: {
  eventId: string;
  awards: Array<{ id: string; name: string }>;
  games: Array<{ id: string; title: string; teamName: string }>;
}) {
  const [state, onSubmit, pending] = useKeepForm(assignAwardWinnerAction, { resetOnOk: true });
  if (awards.length === 0 || games.length === 0) {
    return <p className="text-muted">Önce en az bir ödül ve kesinleştirilmiş bir oyun olmalı.</p>;
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Select id="aw-id" name="awardId" label="Ödül" options={awards.map((a) => [a.id, a.name] as const)} />
      <Select id="aw-game" name="gameId" label="Kazanan oyun" options={games.map((g) => [g.id, `${g.title} (${g.teamName})`] as const)} />
      <Field id="aw-note" name="note" label="Not (isteğe bağlı)" />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Kaydediliyor…" : "Kazananı kaydet"}</button>
    </form>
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
    confirmMessage: "Sonuçlar tüm kullanıcılara ve herkese açık sayfaya yayınlanacak.",
    confirmLabel: "Yayınla",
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
        <button type="submit" disabled={cfgPending} className={btn}>{cfgPending ? "Kaydediliyor…" : "Takvimi kaydet"}</button>
      </form>

      {!announced && (
        <form onSubmit={onPub} className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <input type="hidden" name="eventId" value={eventId} />
          <button type="submit" disabled={pubPending} className="btn">{pubPending ? "Yayınlanıyor…" : "Sonuçları hemen yayınla"}</button>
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
    confirmMessage: "Onayladıktan sonra puanlar kilitlenir ve değiştirilemez.",
    confirmLabel: "Onayla ve kilitle",
  });
  const isApproved = evaluation?.status === "approved";

  return (
    <article className="space-y-5 border-t border-line pt-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">{game.title}</h3>
          <p className="hint">Takım: {teamName}</p>
        </div>
        <Badge tone={isApproved ? "ok" : evaluation ? "info" : "warn"}>
          {isApproved ? "Onaylandı, kilitli" : evaluation ? "Taslak kayıtlı" : "Değerlendirme bekliyor"}
        </Badge>
      </div>

      <p className="text-muted">{game.description}</p>

      <div className="flex flex-wrap gap-2 empty:hidden">
        {previewUrl && <GamePreviewToggle title={game.title} previewUrl={previewUrl} label="Oyunu oyna" />}
        {game.status === "published" && <Link href={`/oyun/${game.slug}`} className={btnSec}><ExternalLink aria-hidden />Oyun sayfası</Link>}
        {game.githubUrl && <a href={game.githubUrl} target="_blank" rel="noopener noreferrer" className={btnSec}><ExternalLink aria-hidden />GitHub</a>}
      </div>

      {criteria.length === 0 ? (
        <p className="text-muted">Organizatör henüz değerlendirme kriterlerini tanımlamamış.</p>
      ) : isApproved ? (
        <div className="space-y-3 border-t border-line pt-4">
          <ul className="divide-y divide-line">
            {criteria.map((c) => (
              <li key={c.id} className="flex justify-between gap-3 py-2">
                <span>{c.label} <span className="text-muted">%{c.weight}</span></span>
                <strong className="tabular-nums">{evaluation.scores[c.id] ?? "—"} / {c.maxScore}</strong>
              </li>
            ))}
          </ul>
          <div><div className="hint">Geri bildirimin</div><p className="mt-0.5">{evaluation.feedback}</p></div>
        </div>
      ) : (
        <div className="space-y-4 border-t border-line pt-4">
          <form onSubmit={onDraft} className="space-y-4" noValidate>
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
                  label={c.label}
                  hint={`${c.minScore}–${c.maxScore} puan, ağırlık %${c.weight}`}
                  required
                />
              ))}
            </div>
            <TextArea
              id={`fb-${game.id}`}
              name="feedback"
              label="Yazılı geri bildirim (onay için en az 5 karakter)"
              defaultValue={evaluation?.feedback ?? ""}
              rows={3}
              required
            />
            <FormMessage {...dState} />
            <button type="submit" disabled={dPending} className="btn">{dPending ? "Kaydediliyor…" : "Taslağı kaydet"}</button>
          </form>

          {evaluation && (
            <form onSubmit={onApprove} className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
              <input type="hidden" name="eventId" value={eventId} />
              <input type="hidden" name="gameId" value={game.id} />
              <button type="submit" disabled={aPending} className={btn}>
                {aPending ? "Onaylanıyor…" : "Değerlendirmeyi onayla ve kilitle"}
              </button>
              <span className="hint">Onaydan sonra puanlar değiştirilemez.</span>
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
    return <Badge tone="ok">Oyun bu oyunda</Badge>;
  }
  if (votedGameId) {
    return <span className="text-[0.9375rem] text-muted">Bu etkinlikte oyunu kullandın.</span>;
  }
  return (
    <form onSubmit={onSubmit} className="inline-flex flex-wrap items-center gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="gameId" value={gameId} />
      {gameSlug && <input type="hidden" name="gameSlug" value={gameSlug} />}
      <button type="submit" disabled={pending} className={btnSm}>{pending ? "Gönderiliyor…" : <><Star aria-hidden />Favorim olarak oyla</>}</button>
      <FormMessage {...state} />
    </form>
  );
}
