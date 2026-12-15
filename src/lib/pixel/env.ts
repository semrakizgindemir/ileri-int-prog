/** Tarayıcı ortamı yardımcıları (yalnızca istemci bileşenlerinden çağrılır). */
import { scenePal, type ScenePal } from "./palette";

export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export const currentPal = (): ScenePal => scenePal(document.documentElement.dataset.palette);
export const cssVar = (el: Element, name: string, fallback: string) => getComputedStyle(el).getPropertyValue(name).trim() || fallback;
export const safeLS = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* özel mod */ } },
};
/** Palet değişince (PalettePicker data-palette'i günceller) çağrılır. Dönen fonksiyon aboneliği bırakır. */
export function onPaletteChange(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-palette"] });
  return () => mo.disconnect();
}
