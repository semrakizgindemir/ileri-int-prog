import { qrToSvgParts } from "@/lib/qr-svg";

/**
 * Taranabilir yüksek kontrastlı SVG QR kod bileşeni (sunucu ve istemci uyumlu, dış servis yok).
 * Her zaman beyaz zemin + siyah modül kullanır (karanlık temada bile kamerayla %100 okunur).
 */
export default function QrCode({
  value,
  size = 180,
  label = "QR kodu",
}: {
  value: string;
  size?: number;
  label?: string;
}) {
  const { viewBoxSize, path } = qrToSvgParts(value);
  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      shapeRendering="crispEdges"
      className="border-2 border-[var(--border)] bg-white"
    >
      <rect width={viewBoxSize} height={viewBoxSize} fill="#ffffff" />
      <path d={path} fill="#000000" />
    </svg>
  );
}
