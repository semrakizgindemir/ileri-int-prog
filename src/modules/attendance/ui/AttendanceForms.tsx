"use client";

import { useEffect, useState } from "react";
import Field from "@/components/ui/Field";
import { Select } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import QrCode from "@/components/ui/QrCode";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { checkInQrAction, issueQrAction, notifyLowAttendanceAction, recordManualAttendanceAction, type QrIssueState } from "../actions";

const btn = "btn btn-primary";
const btnSec = "btn btn-sm";

export function QrIssueForm({
  eventId,
  eventSlug,
  appUrl,
  sessions,
}: {
  eventId: string;
  eventSlug: string;
  appUrl: string;
  sessions: Array<{ id: string; title: string }>;
}) {
  const [state, onSubmit, pending] = useKeepForm<QrIssueState>(issueQrAction);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [copied, setCopied] = useState(false);
  const [projecting, setProjecting] = useState(false);

  useEffect(() => {
    if (!state.expiresAtIso) return;
    const expMs = new Date(state.expiresAtIso).getTime();
    const tick = () => setRemainingSec(Math.max(0, Math.ceil((expMs - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [state.expiresAtIso]);

  const qrUrl = state.qrToken ? `${appUrl.replace(/\/$/, "")}/panel/etkinlik/${eventSlug}/yoklama?qr=${encodeURIComponent(state.qrToken)}` : null;
  const expired = Boolean(state.expiresAtIso) && remainingSec === 0;
  const mm = String(Math.floor(remainingSec / 60)).padStart(2, "0");
  const ss = String(remainingSec % 60).padStart(2, "0");

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Pano erişimi engellendiyse sessiz geç
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3" noValidate>
        <input type="hidden" name="eventId" value={eventId} />
        <div className="min-w-[220px] flex-1">
          <Select id="qr-sess" name="sessionId" label="Oturum" options={sessions.map((s) => [s.id, s.title] as const)} />
        </div>
        <button type="submit" disabled={pending || sessions.length === 0} className={btn}>
          {pending ? "Üretiliyor…" : state.qrToken ? "Yeni QR üret" : "Süreli QR kodu üret"}
        </button>
      </form>
      {sessions.length === 0 && <p className="hint">Önce Oturumlar sayfasından bir eğitim oturumu ekle.</p>}
      <FormMessage error={state.error} ok={state.ok} />

      {state.qrToken && qrUrl && (
        <div
          className={
            projecting
              ? "fixed inset-0 z-(--z-cover) flex flex-col items-center justify-center gap-6 bg-bg p-8 text-center"
              : "flex flex-wrap items-center gap-6 border border-line bg-surface-2/50 p-5"
          }
        >
          <div className={expired ? "opacity-30 grayscale" : ""}>
            <QrCode value={qrUrl} size={projecting ? 340 : 196} label={`${state.sessionTitle ?? "Oturum"} yoklama QR kodu`} />
          </div>
          <div className={projecting ? "space-y-3" : "min-w-0 flex-1 space-y-2"}>
            <div className={projecting ? "text-2xl font-semibold" : "text-base font-semibold"}>{state.sessionTitle}</div>
            <div className={`text-lg font-semibold tabular-nums ${expired ? "text-danger" : ""}`}>
              {expired ? "Süresi doldu, yeni kod üretin" : `Kalan süre: ${mm}:${ss}`}
            </div>
            <p className="text-muted">
              Katılımcılar kodu telefon kamerasıyla okutunca yoklama onay sayfası açılır.
            </p>
            <div className={`flex flex-wrap gap-2 pt-1 ${projecting ? "justify-center" : ""}`}>
              <button type="button" onClick={() => copy(qrUrl)} className={btnSec}>{copied ? "Kopyalandı" : "Bağlantıyı kopyala"}</button>
              <button type="button" onClick={() => setProjecting((v) => !v)} className={btnSec}>
                {projecting ? "Projeksiyondan çık" : "Tam ekran projeksiyon"}
              </button>
            </div>
            <details className="disclosure pt-1">
              <summary>Elle giriş kodunu göster</summary>
              <code className="mt-2 block break-all border border-line bg-surface p-2 font-mono text-[0.9375rem]">{state.qrToken}</code>
            </details>
          </div>
        </div>
      )}
    </div>
  );
}

export function QrCheckInForm({ eventId, initialToken }: { eventId: string; initialToken?: string }) {
  const [state, onSubmit, pending] = useKeepForm(checkInQrAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      {initialToken && (
        <p role="status" className="notice">
          Yoklama kodun QR bağlantısından alındı. Onaylamak için düğmeye bas.
        </p>
      )}
      <Field id="qr-token" name="token" label="QR yoklama kodu" defaultValue={initialToken ?? ""} required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={`${btn} w-full sm:w-auto`}>{pending ? "Gönderiliyor…" : "Yoklamayı onayla"}</button>
    </form>
  );
}

export function ManualAttendanceForm({
  eventId,
  sessions,
  participants,
}: {
  eventId: string;
  sessions: Array<{ id: string; title: string }>;
  participants: Array<{ userId: string; fullName: string }>;
}) {
  const [state, onSubmit, pending] = useKeepForm(recordManualAttendanceAction, { resetOnOk: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select id="ma-sess" name="sessionId" label="Oturum" options={sessions.map((s) => [s.id, s.title] as const)} />
        <Select id="ma-user" name="userId" label="Katılımcı" options={participants.map((p) => [p.userId, p.fullName] as const)} />
        <Select id="ma-st" name="status" label="Durum" defaultValue="present" options={[["present", "Katıldı"], ["late", "Geç"], ["excused", "Mazeretli"], ["absent", "Katılmadı"]]} />
      </div>
      <Field id="ma-reason" name="reason" label="Not / değişiklik gerekçesi" />
      <FormMessage {...state} />
      <button type="submit" disabled={pending || sessions.length === 0 || participants.length === 0} className={btn}>{pending ? "Kaydediliyor…" : "Yoklamayı kaydet"}</button>
      {(sessions.length === 0 || participants.length === 0) && <p className="hint">{sessions.length === 0 ? "Önce bir eğitim oturumu eklenmeli." : "Bu etkinlikte henüz katılımcı yok."}</p>}
    </form>
  );
}

export function NotifyLowAttendanceButton({ eventId, atRiskCount }: { eventId: string; atRiskCount: number }) {
  const [state, onSubmit, pending] = useKeepForm(notifyLowAttendanceAction, {
    confirmMessage: `Eşik altındaki ${atRiskCount} katılımcıya devam uyarısı gönderilecek.`,
    confirmLabel: "Gönder",
    toast: true,
  });
  return (
    <form onSubmit={onSubmit} className="inline-flex flex-wrap items-center gap-3">
      <input type="hidden" name="eventId" value={eventId} />
      <button type="submit" disabled={pending || atRiskCount === 0} className={btnSec}>
        {pending ? "Gönderiliyor…" : `Eşik altındakileri uyar (${atRiskCount})`}
      </button>
      {atRiskCount === 0 && <span className="hint">Eşiğin altında katılımcı yok.</span>}
      <FormMessage error={state.error} />
    </form>
  );
}
