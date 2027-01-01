"use client";

import { CircleCheck, CircleHelp, TriangleAlert, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export type ConfirmOptions = { message: string; confirmLabel?: string; danger?: boolean };
type Feedback = { confirm: (o: ConfirmOptions) => Promise<boolean>; toast: (message: string) => void };

// Sağlayıcı yoksa tarayıcının kendi onay penceresi kullanılır.
const FeedbackContext = createContext<Feedback>({
  confirm: async (o) => window.confirm(o.message),
  toast: () => {},
});
export const useFeedback = () => useContext(FeedbackContext);

/** Kendiliğinden kapanan bildirim. Uzun yazı daha uzun durur; üstüne gelince ya da odaklanınca süre işlemez. */
function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  const [held, setHeld] = useState(false);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (held) return;
    const t = setTimeout(() => close.current(), 5000 + 50 * message.length);
    return () => clearTimeout(t);
  }, [held, message]);
  return (
    <div className="toast" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <CircleCheck aria-hidden /><span>{message}</span>
      <button type="button" onClick={onClose} aria-label="Bildirimi kapat"><X aria-hidden /></button>
    </div>
  );
}

/** Uygulama içi onay penceresi ve kısa başarı bildirimleri. */
export default function FeedbackProvider({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const nextId = useRef(0);
  const [ask, setAsk] = useState<ConfirmOptions | null>(null);
  const [toasts, setToasts] = useState<Array<{ id: number; message: string }>>([]);

  const confirm = useCallback((o: ConfirmOptions) => {
    setAsk(o);
    dialog.current?.showModal();
    return new Promise<boolean>((resolve) => { resolver.current = resolve; });
  }, []);

  const stack = useRef<HTMLDivElement>(null);
  // Bildirim kabı "popover": açık bir pencerenin (sağ panel) de üstünde görünsün diye her bildirimde öne alınır.
  useEffect(() => { stack.current?.showPopover?.(); }, []);

  const toast = useCallback((message: string) => {
    stack.current?.hidePopover?.();
    stack.current?.showPopover?.();
    const id = ++nextId.current;
    setToasts((t) => [...t.slice(-2), { id, message }]);
  }, []);

  const answer = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    dialog.current?.close();
  };

  const value = useMemo(() => ({ confirm, toast }), [confirm, toast]);
  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <dialog ref={dialog} role="alertdialog" className="modal modal-sm" aria-labelledby="confirm-title" aria-describedby="confirm-text" onClose={() => answer(false)}>
        <div className="flex gap-4 p-5">
          <span aria-hidden className={`grid size-10 shrink-0 place-items-center [&_svg]:size-5 ${ask?.danger ? "bg-danger-bg text-danger" : "bg-surface-2 text-muted"}`}>{ask?.danger ? <TriangleAlert /> : <CircleHelp />}</span>
          <div className="min-w-0 space-y-2">
            <h2 id="confirm-title" className="text-base font-semibold">Onaylıyor musun?</h2>
            <p id="confirm-text" className="break-words text-muted">{ask?.message}</p>
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4">
          <button type="button" className="btn" onClick={() => answer(false)}>Vazgeç</button>
          <button type="button" className={`btn ${ask?.danger ? "btn-danger" : "btn-primary"}`} onClick={() => answer(true)}>
            {ask?.confirmLabel ?? "Devam et"}
          </button>
        </div>
      </dialog>
      <div ref={stack} popover="manual" className="toasts" aria-live="polite">
        {toasts.map((t) => <Toast key={t.id} message={t.message} onClose={() => setToasts((all) => all.filter((x) => x.id !== t.id))} />)}
      </div>
    </FeedbackContext.Provider>
  );
}
