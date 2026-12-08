"use client";

import { useState } from "react";

export default function ThemeToggle() {
  const [theme, setTheme] = useState(() =>
    typeof document === "undefined" ? "dark" : (document.documentElement.dataset.theme ?? "dark"),
  );

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
    setTheme(next);
  };

  return (
    <button
      onClick={toggle}
      aria-label={theme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
      className="grid h-10 w-10 place-items-center rounded-lg border border-line bg-surface/70 text-lg backdrop-blur transition hover:scale-110 hover:border-accent"
      suppressHydrationWarning
    >
      <span suppressHydrationWarning>{theme === "dark" ? "☀" : "☾"}</span>
    </button>
  );
}
