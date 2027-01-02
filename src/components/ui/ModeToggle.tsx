"use client";

import { Moon, Sun, SunMoon } from "lucide-react";

/**
 * Açık/koyu görünüm düğmesi; tercih bir yıl çerezde kalır.
 * `labelled`: gidilecek görünümü adıyla yazar. Hangisinin görüneceğini CSS seçer (html[data-mode]), sunucu çizimiyle uyuşmazlık olmaz.
 */
export default function ModeToggle({ className = "btn btn-ghost btn-icon", labelled = false }: { className?: string; labelled?: boolean }) {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.mode === "light" ? "dark" : "light";
    root.dataset.mode = next;
    window.dispatchEvent(new Event("resize")); // tuval çizimleri yeni renklerle yenilensin
    document.cookie = `mode=${next}; path=/; max-age=31536000; samesite=lax`;
  }
  if (labelled) {
    return (
      <button type="button" onClick={toggle} className={className} title="Açık / koyu görünüm">
        <span className="to-light"><Sun aria-hidden /><b>Yaza geç</b></span>
        <span className="to-dark"><Moon aria-hidden /><b>Geceye geç</b></span>
        <span className="sr-only">, Açık / koyu görünüm</span>
      </button>
    );
  }
  return (
    <button type="button" onClick={toggle} className={className} aria-label="Açık / koyu görünüm" title="Açık / koyu görünüm">
      <SunMoon aria-hidden className="size-5" />
    </button>
  );
}
