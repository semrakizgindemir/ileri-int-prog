"use client";

import { Play, X } from "lucide-react";
import { useState } from "react";

/**
 * İzole GAME_ORIGIN sandbox iframe önizleyici (yayınlanmamış kesinleşen oyunları organizatör/jüri/takım test eder).
 */
export default function GamePreviewToggle({
  title,
  previewUrl,
  label = "Oyunu tarayıcıda test et",
}: {
  title: string;
  previewUrl: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className={open ? "w-full space-y-3" : ""}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="btn btn-sm"
      >
        {open ? <><X aria-hidden />Önizlemeyi kapat</> : <><Play aria-hidden />{label}</>}
      </button>
      {open && (
        <div className="overflow-hidden rounded-lg border border-line bg-black">
          <iframe
            title={`${title} — Önizleme`}
            src={previewUrl}
            sandbox="allow-scripts allow-pointer-lock"
            referrerPolicy="no-referrer"
            allow="fullscreen"
            className="h-[460px] w-full bg-black"
          />
        </div>
      )}
    </div>
  );
}
