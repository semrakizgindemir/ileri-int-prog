"use client";

import { CircleCheck } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export type ConfirmOptions = { message: string; confirmLabel?: string; danger?: boolean };
type Feedback = { confirm: (o: ConfirmOptions) => Promise<boolean>; toast: (message: string) => void };

// Sağlayıcı yoksa (herkese açık sayfalar) tarayıcının kendi onay penceresi kullanılır.
const FeedbackContext = createContext<Feedback>({
  confirm: async (o) => window.confirm(o.message),
  toast: () => {},
});
export const useFeedback = () => useContext(FeedbackContext);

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
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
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
      <dialog ref={dialog} className="modal modal-sm" aria-labelledby="confirm-title" aria-describedby="confirm-text" onClose={() => answer(false)}>
        <div className="space-y-2 p-5">
          <h2 id="confirm-title" className="text-base font-semibold">Onaylıyor musun?</h2>
          <p id="confirm-text" className="text-muted">{ask?.message}</p>
        </div>
        <div className="flex justify-end gap-2 border-t border-line px-5 py-3.5">
          <button type="button" className="btn" onClick={() => answer(false)}>Vazgeç</button>
          <button type="button" className={`btn ${ask?.danger ? "btn-danger" : "btn-primary"}`} onClick={() => answer(true)}>
            {ask?.confirmLabel ?? "Devam et"}
          </button>
        </div>
      </dialog>
      <div ref={stack} popover="manual" className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast"><CircleCheck aria-hidden /><span>{t.message}</span></div>
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}
