/** Tarayıcı ortamı yardımcıları (yalnızca istemci bileşenlerinden çağrılır). */
import { scenePal, type ScenePal } from "./palette";

export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** `el` verilirse en yakın `data-palette` (etkinliğin kendi teması), yoksa sitenin paleti. */
export const currentPal = (el?: Element | null): ScenePal => {
  const d = document.documentElement.dataset;
  return scenePal(el?.closest<HTMLElement>("[data-palette]")?.dataset.palette ?? d.palette, d.mode === "light");
};
export const cssVar = (el: Element, name: string, fallback: string) => getComputedStyle(el).getPropertyValue(name).trim() || fallback;
export const safeLS = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* özel mod */ } },
};
/** Palet ya da açık/koyu görünüm değişince çağrılır. Dönen fonksiyon aboneliği bırakır. */
export function onPaletteChange(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-palette", "data-mode"] });
  return () => mo.disconnect();
}
