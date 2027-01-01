"use client";

import { X } from "lucide-react";
import { createContext, useContext, useId, useMemo, useRef, type ReactNode } from "react";

/** Modal içindeki form başarıyla kaydedince pencereyi kapatabilsin diye formlara verilen bağlam (useKeepForm okur). */
const ModalContext = createContext<{ close: () => void } | null>(null);
export const useModal = () => useContext(ModalContext);

/** Düğmesi ve penceresi bir arada: yerel <dialog> (odak tuzağı, Esc ve arka plan tarayıcıdan gelir). */
export default function Modal({
  trigger,
  title,
  description,
  size = "md",
  className = "btn",
  triggerLabel,
  inArchive,
  children,
}: {
  trigger: ReactNode;
  title: string;
  description?: ReactNode;
  size?: "sm" | "md" | "lg";
  className?: string;
  triggerLabel?: string;
  /** Arşivlenmiş etkinlikte de açık kalan işlem (ui.css [data-archived] diğer pencereleri gizler). */
  inArchive?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const ctx = useMemo(() => ({ close: () => ref.current?.close() }), []);

  function open() {
    const d = ref.current;
    if (!d) return;
    d.showModal();
    // Fareyle çalışılan ekranda ilk alana odaklan; dokunmatikte klavyeyi zorla açma.
    if (window.matchMedia("(pointer: fine)").matches) {
      d.querySelector<HTMLElement>("input:not([type=hidden]):not([type=checkbox]), select, textarea")?.focus();
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={open} aria-haspopup="dialog" data-open={inArchive || undefined} aria-label={triggerLabel} title={triggerLabel}>
        {trigger}
      </button>
      <dialog
        ref={ref}
        className={`modal ${size === "sm" ? "modal-sm" : size === "lg" ? "modal-lg" : ""}`}
        aria-labelledby={titleId}
        onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-surface px-5 py-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold">{title}</h2>
            {description && <p className="mt-0.5 hint font-normal">{description}</p>}
          </div>
          <button type="button" className="btn btn-ghost btn-icon btn-sm -mr-2 -mt-1" aria-label="Pencereyi kapat" onClick={() => ref.current?.close()}>
            <X aria-hidden />
          </button>
        </div>
        <div className="p-5 font-normal"><ModalContext.Provider value={ctx}>{children}</ModalContext.Provider></div>
      </dialog>
    </>
  );
}
