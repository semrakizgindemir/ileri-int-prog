// node design-lab/panel/build.mjs → design-lab/panel.html (tek dosya; simgeler lucide-react'ten gömülür)
import { readFileSync, writeFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as L from "lucide-react";
import { buildSync } from "esbuild";
const at = (f) => new URL(f, import.meta.url), js = readFileSync(at("app.js"), "utf8");
// Sahne kodu ve renkler siteden: src/lib/pixel + globals.css
const px = buildSync({ stdin: { contents: 'export * from "./draw";export * from "./render";export * from "./runner";export * from "./palette";export { mix } from "./util";', resolveDir: new URL("../../src/lib/pixel", import.meta.url).pathname, loader: "ts" }, bundle: true, minify: true, format: "iife", globalName: "PX", write: false }).outputFiles[0].text;
const globals = readFileSync(at("../../src/app/globals.css"), "utf8");
const tokens = ["yagmur", "poster"].map((p) => globals.match(new RegExp(`\\[data-palette="${p}"\\] \\{[^}]+\\}`))[0]).join("\n");
const names = [...new Set([...js.matchAll(/"([A-Z][A-Za-z]*\d?)"/g)].map((m) => m[1]))].filter((n) => L[n]?.render || typeof L[n] === "function");
const icons = Object.fromEntries(names.map((n) => [n, renderToStaticMarkup(createElement(L[n], { "aria-hidden": true })).replace(/ class="[^"]*"| width="24"| height="24"| xmlns="[^"]*"/g, "")]));
writeFileSync(at("../panel.html"), `<!DOCTYPE html>
<html lang="tr" data-palette="yagmur"><head><meta charset="utf-8"><title>Panel yönleri</title>
<meta name="claude:search" content="Game Jam yönetim panelinin landing sayfasıyla aynı piksel dilinde tıklanabilir prototipi: vitrin, giriş ve organizatör paneli. Panel menüsü dinozorun ilerlediği altı duraklı parkurdur. Admin panel, dashboard mock-up. Veriler sentetiktir.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400..800&family=Pixelify+Sans:wght@400..700&family=Press+Start+2P&family=Space+Grotesk:wght@400..700&display=swap">
<style>
${tokens}
${readFileSync(at("style.css"), "utf8")}</style></head><body>
<div id="proto"><button data-scr="vitrin">1 Vitrin</button><button data-scr="giris">2 Giriş</button><button data-scr="panel">3 Panel</button><i></i><button id="mode">Afiş (açık)</button></div>
<div id="app"></div>
<script>${px}
const ICONS=${JSON.stringify(icons)};
${js}</script></body></html>
`);
console.log(names.length, "simge");
