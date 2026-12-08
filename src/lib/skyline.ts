// Deterministik piksel şehir silüeti → SVG data URI (CSS mask olarak kullanılır).
export function skyline(seed: number, minH: number, maxH: number, tile = 960): string {
  let s = seed >>> 0;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const U = 24;
  const H = maxH + 24;
  let x = 0;
  let body = "";
  while (x < tile) {
    const w = Math.min(U * (2 + Math.floor(rnd() * 3)), tile - x);
    const h = Math.round((minH + rnd() * (maxH - minH)) / 8) * 8;
    body += `<rect x="${x}" y="${H - h}" width="${w}" height="${h}"/>`;
    if (rnd() > 0.55 && w > U) body += `<rect x="${x + U / 2}" y="${H - h - 16}" width="${w - U}" height="16"/>`;
    if (rnd() > 0.8) body += `<rect x="${x + w / 2 - 4}" y="${H - h - 40}" width="8" height="24"/>`;
    x += w;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${H}" viewBox="0 0 ${tile} ${H}">${body}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** Zemindeki piksel/çakıl dokusu (tekrarlayan döşeme). */
export function groundDots(tile = 480): string {
  let s = 7;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  let body = "";
  for (let i = 0; i < 26; i++) {
    body += `<rect x="${Math.floor(rnd() * (tile / 4)) * 4}" y="${Math.floor(rnd() * 5) * 4 + 8}" width="${rnd() > 0.6 ? 8 : 4}" height="4"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="32" viewBox="0 0 ${tile} 32"><g fill="#fff" fill-opacity=".35">${body}</g></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
