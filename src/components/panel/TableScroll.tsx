"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Tablo sığmayınca yana kayar. Yalnızca o zaman klavyeyle odaklanabilir ki ok tuşlarıyla kaydırılabilsin. `relative`: sr-only öğeler kutunun dışına kaçmasın. */
export default function TableScroll({ label, children }: { label: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setScrolls(el.scrollWidth > el.clientWidth + 1));
    watch.observe(el);
    if (el.firstElementChild) watch.observe(el.firstElementChild);
    return () => watch.disconnect();
  }, []);
  return <div ref={box} className="relative overflow-x-auto" {...(scrolls && { tabIndex: 0, role: "region", "aria-label": `${label}, yana kaydırılabilir` })}>{children}</div>;
}
