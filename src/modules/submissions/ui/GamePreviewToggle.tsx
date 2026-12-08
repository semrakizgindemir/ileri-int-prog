"use client";

import { useState } from "react";

/**
 * İzole GAME_ORIGIN sandbox iframe önizleyici (yayınlanmamış kesinleşen oyunları organizatör/jüri/takım test eder).
 */
export default function GamePreviewToggle({
  title,
  previewUrl,
  label = "Oyunu tarayıcıda test et ▶",
}: {
  title: string;
  previewUrl: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="px-btn bg-surface px-3 py-1.5 text-xs"
      >
        {open ? "Önizlemeyi kapat" : label}
      </button>
      {open && (
        <div className="border-2 border-[var(--border)] bg-black p-1">
          <iframe
            title={`${title} — Önizleme`}
            src={previewUrl}
            sandbox="allow-scripts allow-pointer-lock allow-fullscreen"
            referrerPolicy="no-referrer"
            allow="fullscreen"
            className="h-[460px] w-full bg-black"
          />
        </div>
      )}
    </div>
  );
}
