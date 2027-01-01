"use client";

import { useEffect, useState } from "react";

const two = (n: number) => String(n).padStart(2, "0");

/** Geri sayım: "353 gün 04:12:08". Gün sayısı kaç haneli olursa olsun sığar. */
export default function Countdown({ target, label }: { target: string; label: string }) {
  const end = new Date(target).getTime();
  const [now, setNow] = useState<number | null>(null); // SSR/hydration uyumu için ilk çizimde boş

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0), id = setInterval(tick, 1000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, []);

  const s = now === null ? null : Math.max(0, Math.floor((end - now) / 1000));
  const days = s === null ? 0 : Math.floor(s / 86400);
  return (
    <div role="timer" aria-label={label} className="clock">
      <span className="clock-n">
        {days > 0 && <>{days}<i>gün</i></>}
        {s === null ? "--:--:--" : [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map(two).join(":")}
      </span>
      <small>{label}</small>
    </div>
  );
}
