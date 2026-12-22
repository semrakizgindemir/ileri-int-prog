"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

/** Adresle açılan sağ panel (yerel <dialog>: odak tuzağı ve Esc tarayıcıdan). Kapatınca geri gidilir. */
export default function Sheet({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="modal sheet" aria-label={label} onClose={() => router.back()} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="space-y-5 p-5">
        <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Paneli kapat" onClick={() => ref.current?.close()}><X aria-hidden /></button>
        {children}
      </div>
    </dialog>
  );
}
