"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Kişinin yazdığı uzun metin: dört satırda kesilir, sığmıyorsa altında "Devamını oku" çıkar. */
export default function LongText({ children, className = "" }: { children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [clipped, setClipped] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || open) return;
    const watch = new ResizeObserver(() => setClipped(el.scrollHeight > el.clientHeight + 1));
    watch.observe(el);
    return () => watch.disconnect();
  }, [open]);
  return (
    <div className="min-w-0">
      <div ref={box} className={`whitespace-pre-line break-words ${open ? "" : "line-clamp-4"} ${className}`}>{children}</div>
      {clipped && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="btn btn-ghost btn-sm -ml-4">{open ? "Kısalt" : "Devamını oku"}</button>}
    </div>
  );
}
