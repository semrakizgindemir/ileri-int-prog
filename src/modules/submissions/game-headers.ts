/**
 * HTML5 oyun dosyalarının yanıt başlıkları (PDF 12 ve 24, kabul 23).
 * Güvenlik sınırı ayrı köken ile `allow-same-origin` içermeyen sandbox'tır: oyun, ana sitenin çerezine, DOM'una ve depolamasına erişemez.
 * Bu sınırın içinde oyun motoru çıktılarının (Godot, Unity) satır içi betik, WASM ve kendi dosyalarını fetch etmesine izin verilir.
 * Sandbox kökeni "null" olduğundan fetch ve modül betikleri CORS başlığı ister; yanıt çereze bağlı değildir, `*` güvenlidir.
 * `connect-src 'self'`: oyun dış sunuculara veri gönderemez.
 */
export function gameAssetHeaders(mime: string, appOrigin: string, cacheControl: string): Record<string, string> {
  return {
    "Content-Type": mime,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "cross-origin",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": cacheControl,
    "Content-Security-Policy": [
      "sandbox allow-scripts allow-pointer-lock",
      "default-src 'self' blob: data:",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:",
      "style-src 'self' 'unsafe-inline'",
      "connect-src 'self' blob: data:",
      `frame-ancestors ${appOrigin}`,
    ].join("; "),
  };
}
