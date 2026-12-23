"use client";

import UploadProgress from "@/components/ui/UploadProgress";
import { uploadWithProgress } from "@/lib/upload";
import { useState } from "react";

const MAX_EDGE = 1600;

/**
 * Görseli tarayıcıda küçültüp yeniden kodlar (PDF 16 görsel optimizasyonu; konum gibi EXIF verisi de düşer).
 * Bu bir güvenlik denetimi değildir: tür, boyut ve içerik sunucuda ayrıca denetlenir.
 */
async function optimize(file: File): Promise<{ body: Blob; name: string }> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const type = file.type === "image/png" ? "image/png" : "image/jpeg"; // PNG saydamlığı korunur
    const body = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.85));
    if (body) return { body, name: `${file.name.replace(/\.[^.]*$/, "")}.${type === "image/png" ? "png" : "jpg"}` };
  } catch { /* çözülemeyen dosya olduğu gibi gider; sunucu reddeder */ }
  return { body: file, name: file.name };
}

/** Dosya seçilince yükler; formdaki `name` alanına dönen adres yazılır. */
export default function ImageUpload(props: { eventSlug: string; purpose: "media" | "team"; name: string; label: string; initial?: string | null }) {
  const [url, setUrl] = useState(props.initial ?? "");
  const [state, setState] = useState<{ busy?: boolean; error?: string; percent?: number }>({});
  const id = `img-${props.name}`;

  async function onFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    setState({ busy: true });
    const { body, name } = await optimize(file);
    try {
      const res = await uploadWithProgress<{ url?: string }>(
        `/api/events/${encodeURIComponent(props.eventSlug)}/images?purpose=${props.purpose}`, body,
        { "x-file-name": encodeURIComponent(name), "content-type": "application/octet-stream" },
        (percent) => setState({ busy: true, percent }),
      );
      const out = res.data;
      if (!res.ok || !out.url) return setState({ error: out.error ?? "Görsel yüklenemedi." });
      setUrl(out.url);
      setState({});
    } catch {
      setState({ error: "Bağlantı hatası; tekrar deneyin." });
    } finally {
      input.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="label-text">{props.label}</label>
      <input type="hidden" name={props.name} value={url} />
      {url && (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- yetkili uçtan gelen kullanıcı görseli; next/image önbelleği yetkiyi atlar */}
          <img src={url} alt="" className="size-20 rounded-lg border border-line object-cover" />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUrl("")}>Kaldır<span className="sr-only">: {props.label}</span></button>
        </div>
      )}
      <input id={id} type="file" accept="image/png,image/jpeg" className="input" onChange={(e) => void onFile(e.currentTarget)} />
      <UploadProgress percent={state.busy ? (state.percent ?? 0) : null} />
      <p role="status" className="hint">{state.busy ? "Yükleniyor…" : state.error ? <span className="text-danger">{state.error}</span> : "PNG veya JPEG."}</p>
    </div>
  );
}
