/** İlerleme bildiren dosya yükleme (tarayıcı). `fetch` yükleme ilerlemesi vermediği için XHR kullanılır. */
export function uploadWithProgress<T>(url: string, body: Blob, headers: Record<string, string>, onProgress: (percent: number) => void) {
  return new Promise<{ ok: boolean; data: T & { error?: string } }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let data = {} as T & { error?: string };
      try { data = JSON.parse(xhr.responseText) as typeof data; } catch { /* gövde JSON değilse hata iletisi boş kalır */ }
      resolve({ ok: xhr.status >= 200 && xhr.status < 300, data });
    };
    xhr.onerror = () => reject(new Error("upload failed"));
    xhr.send(body);
  });
}
