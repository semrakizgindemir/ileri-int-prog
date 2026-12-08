"use client";

import Field from "@/components/ui/Field";
import { Select } from "@/components/ui/FormControls";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { checkInQrAction, issueQrAction, recordManualAttendanceAction } from "../actions";

const btn = "px-btn bg-band px-4 py-2 text-sm text-on-band disabled:opacity-60";

export function QrIssueForm({ eventId, sessions }: { eventId: string; sessions: Array<{ id: string; title: string }> }) {
  const [state, onSubmit, pending] = useKeepForm(issueQrAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Select id="qr-sess" name="sessionId" label="Oturum" options={sessions.map((s) => [s.id, s.title] as const)} />
      <button type="submit" disabled={pending || sessions.length === 0} className={btn}>{pending ? "Üretiliyor…" : "Süreli QR kodu üret"}</button>
      <FormMessage {...state} />
    </form>
  );
}

export function QrCheckInForm({ eventId }: { eventId: string }) {
  const [state, onSubmit, pending] = useKeepForm(checkInQrAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <Field id="qr-token" name="token" label="QR yoklama kodu" required />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className={btn}>{pending ? "Gönderiliyor…" : "Yoklamayı onayla"}</button>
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
  const [state, onSubmit, pending] = useKeepForm(recordManualAttendanceAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Select id="ma-sess" name="sessionId" label="Oturum" options={sessions.map((s) => [s.id, s.title] as const)} />
        <Select id="ma-user" name="userId" label="Katılımcı" options={participants.map((p) => [p.userId, p.fullName] as const)} />
        <Select id="ma-st" name="status" label="Durum" defaultValue="present" options={[["present", "Katıldı"], ["late", "Geç"], ["excused", "Mazeretli"], ["absent", "Katılmadı"]]} />
      </div>
      <Field id="ma-reason" name="reason" label="Not / değişiklik gerekçesi" />
      <FormMessage {...state} />
      <button type="submit" disabled={pending || sessions.length === 0 || participants.length === 0} className={btn}>Kaydet</button>
    </form>
  );
}
