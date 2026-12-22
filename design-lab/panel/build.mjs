// node design-lab/panel/build.mjs → design-lab/panel.html (tek dosya; simgeler lucide-react'ten gömülür)
import { readFileSync, writeFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as L from "lucide-react";
const at = (f) => new URL(f, import.meta.url), js = readFileSync(at("app.js"), "utf8");
const names = [...new Set([...js.matchAll(/"([A-Z][A-Za-z]*\d?)"/g)].map((m) => m[1]))].filter((n) => L[n]?.render || typeof L[n] === "function");
const icons = Object.fromEntries(names.map((n) => [n, renderToStaticMarkup(createElement(L[n], { "aria-hidden": true })).replace(/ class="[^"]*"| width="24"| height="24"| xmlns="[^"]*"/g, "")]));
writeFileSync(at("../panel.html"), `<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><title>Panel yönleri</title>
<meta name="claude:search" content="Game Jam yönetim panelinin üç tasarım yönünü karşılaştıran tıklanabilir prototip: çerçeveli kenar çubuğu, süreç başlığı ve liste ile ayrıntı düzeni. Üst çubuktan yön ve açık ya da koyu tema seçilir. Admin panel, dashboard mock-up. Veriler sentetiktir.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400..800&family=Geist:wght@400..800&family=Inter:wght@400..800&display=swap">
<style>
${readFileSync(at("style.css"), "utf8")}</style></head><body>
<div id="proto"><span>Örnek veriyle prototip</span><button data-set="a">A Sade çerçeve</button><button data-set="b">B Süreç başlıkta</button><button data-set="c">C Liste ve ayrıntı</button><i></i><button id="mode">Koyu tema</button></div>
<div id="app" data-v="a"></div>
<script>const ICONS=${JSON.stringify(icons)};
${js}</script></body></html>
`);
console.log(names.length, "simge");
