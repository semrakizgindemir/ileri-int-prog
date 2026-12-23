"use client";

import { SunMoon } from "lucide-react";

/** Açık/koyu görünüm düğmesi; tercih bir yıl çerezde kalır. */
export default function ModeToggle({ className = "btn btn-ghost btn-icon" }: { className?: string }) {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.mode === "light" ? "dark" : "light";
    root.dataset.mode = next;
    window.dispatchEvent(new Event("resize")); // tuval çizimleri yeni renklerle yenilensin
    document.cookie = `mode=${next}; path=/; max-age=31536000; samesite=lax`;
  }
  return (
    <button type="button" onClick={toggle} className={className} aria-label="Açık / koyu görünüm" title="Açık / koyu görünüm">
      <SunMoon aria-hidden className="size-5" />
    </button>
  );
}
