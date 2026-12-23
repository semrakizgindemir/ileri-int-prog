/** Yükleme çubuğu; `percent` null ise görünmez. */
export default function UploadProgress({ percent }: { percent: number | null }) {
  if (percent === null) return null;
  return (
    <div className="flex items-center gap-3">
      <progress className="h-2 flex-1 accent-[var(--accent)]" max={100} value={percent} aria-label="Yükleme ilerlemesi" />
      <span className="hint font-mono">%{percent}</span>
    </div>
  );
}
