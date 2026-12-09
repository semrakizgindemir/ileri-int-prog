/* Piksel dinozor (önden görünüm) — iki sayfada ortak. Kare kare çizim: drawDino(ctx, opts) */
const PALS = {
  sis:      { name: "Sis", bg: "#0d1a1a", surface: "#142524", surface2: "#1c3230", fg: "#eef2e6", muted: "#b4c4bc", red: "#2b5c54", ember: "#f2b84b", line: "#6a9a8e", sky: ["#0b1a1c", "#27504a", "#9dbbb0"], sun: "#f4e3b0", sun2: "#fff6d6", fog: "#a9c2b8", ground: "#0f2220", grid: "#7fb0a0", tree: "#5aa377", leaf: ["#e8b04a", "#c9792b", "#8c4a22"], turb: "#d3dfd8", rain: 0.0, mist: 0.9, leaves: 0.45, trees: "pine" },
  yagmur:   { name: "Yağmur", bg: "#0b1220", surface: "#111d33", surface2: "#18284a", fg: "#e9f0fa", muted: "#a8b8d0", red: "#27508a", ember: "#ffc857", line: "#6f93c4", sky: ["#060b16", "#1a2f52", "#6a88b4"], sun: "#cfe0f5", sun2: "#ffffff", fog: "#7f9cc0", ground: "#0a1424", grid: "#6f93c4", tree: "#4f9aa3", leaf: ["#ffc857", "#d98a3a", "#8f5a2a"], turb: "#c3d1e6", rain: 1.0, mist: 0.55, leaves: 0.25, trees: "pine" },
  sonbahar: { name: "Sonbahar", bg: "#1c1410", surface: "#2a1e16", surface2: "#3a291d", fg: "#f3e8d6", muted: "#cdbba0", red: "#7a4320", ember: "#e8892d", line: "#a98660", sky: ["#1a1210", "#5a4636", "#d9b58a"], sun: "#f0c98a", sun2: "#fbe9c4", fog: "#b49a80", ground: "#1a120e", grid: "#c9915a", tree: "#d0762a", leaf: ["#e8892d", "#c24e1c", "#8a3a16"], turb: "#e2d6c4", rain: 0.15, mist: 0.45, leaves: 1.0, trees: "round" },
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function mix(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return "#" + [0, 1, 2].map(i => Math.round(lerp(A[i], B[i], t)).toString(16).padStart(2, "0")).join(""); }
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* Sol yarılar (9 sütun; son sütun orta eksen). Aynalanarak 17 sütun olur. '#' gövde 'b' karın 'e' göz 'p' gözbebeği 'm' ağız içi 't' diş */
const mirror = (h) => h + h.slice(0, -1).split("").reverse().join("");
const HEAD_TOP = ["....s.s.s", "...######", "..#######", ".########", ".##mmmm##", ".##eeeep#", ".########", "..#######", "...#n####", "...######"];
const JAW_CLOSED = ["..mmmmmmm", "..#######", "...######", "...######", "...######"];
const JAW_OPEN = ["..tmtmtmm", "..mmmmmmm", "..mmmmmmm", "..tmtmtmm", "...######"];
const TORSO = ["...######", "..#######", "..#bbbbbb", "##.#bbbbb", "##.#bbbbb", "t#.#bbbbb", "..#bbbbbb", "..#bbbbbb", ".###bbbbb", ".########", "..#######", "...######"];
const SPR_W = 17, BODY_ROWS = HEAD_TOP.length + 5 + TORSO.length, LEG_ROWS = 6, TOTAL_ROWS = BODY_ROWS + LEG_ROWS; // 26 + 6 = 32
const ROWS_CLOSED = [...HEAD_TOP, ...JAW_CLOSED, ...TORSO].map(mirror);
const ROWS_OPEN = [...HEAD_TOP, ...JAW_OPEN, ...TORSO].map(mirror);


/* ---- Yandan Chrome dinozoru (posterdeki karakter), sağa bakar ---- */
const SIDE_CLOSED = ["........##########..", "........############", "........##e#########", "........############", "........############", "........############", "........#######.....", "........#######.....", "#.......#########...", "#.....############..", "##....#############.", "###..##############.", "####################", ".###################", "..##################", "...#################", "....################", ".....##############.", "......############.."];
const SIDE_OPEN = SIDE_CLOSED.slice();
SIDE_OPEN[5] = "........#######tmtmt"; SIDE_OPEN[6] = "........#######mtmtm"; SIDE_OPEN[7] = "........############";
const SIDE_LEG_A = [".......###..###.....", ".......###..###.....", ".......###..........", ".......######......."];
const SIDE_LEG_B = [".......###..###.....", ".......###..###.....", "............###.....", "............######.."];
const SIDE_W = 20, SIDE_ROWS = 19, SIDE_TOTAL = 23;
function drawDinoSide(ctx, o) {
  const { cx, feetY, u, pal } = o, step = o.step || 0, fog = o.fog || 0, open = (o.open || 0) > 0.3;
  const rows = open ? SIDE_OPEN : SIDE_CLOSED, legs = Math.floor(step * 2) % 2 === 0 ? SIDE_LEG_A : SIDE_LEG_B;
  const bob = -(o.bob ?? 1) * Math.abs(Math.sin(step * Math.PI)) * 0.6;
  const top = feetY - SIDE_TOTAL * u + bob * u, x0 = cx - (SIDE_W / 2) * u;
  const col = { "#": mix(pal.fg, pal.fog, fog), e: mix(pal.ember, pal.fog, fog * 0.6), m: "#14030a", t: mix(pal.fg, pal.fog, fog) };
  const outline = mix("#000000", pal.bg, 0.5);
  const all = [...rows, ...legs];
  for (const pass of u >= 2 ? [1, 0] : [0]) {
    const e = pass ? Math.max(0.5, u * 0.55) : 0;
    for (let y = 0; y < all.length; y++) for (let x = 0; x < SIDE_W; x++) {
      const ch = all[y][x]; if (ch === ".") continue;
      const xa = Math.round(x0 + x * u - e), ya = Math.round(top + y * u - e), xb = Math.round(x0 + (x + 1) * u + e), yb = Math.round(top + (y + 1) * u + e);
      ctx.fillStyle = pass ? outline : col[ch] || col["#"]; ctx.fillRect(xa, ya, xb - xa, yb - ya);
    }
  }
}

/* opts: cx (orta x), feetY, u (piksel boyu), step (yürüme fazı), open (0..1 ağız), pal, fog (0..1), bob (0..1) */
function drawDino(ctx, o) {
  if ((o.view || document.documentElement.dataset.dino || "side") === "side") return drawDinoSide(ctx, o);
  const { cx, feetY, u, pal } = o, step = o.step || 0, rows = (o.open || 0) > 0.3 ? ROWS_OPEN : ROWS_CLOSED;
  const bob = -(o.bob ?? 1) * Math.abs(Math.sin(step * Math.PI)) * 0.8;
  const top = feetY - TOTAL_ROWS * u + bob * u, x0 = cx - (SPR_W / 2) * u;
  const fog = o.fog || 0;
  const col = { "#": mix(pal.fg, pal.fog, fog), s: mix(pal.fg, pal.red, 0.45 * (1 - fog)), n: "#14030a", b: mix(mix(pal.fg, pal.ember, 0.28), pal.fog, fog), e: mix(pal.ember, pal.fog, fog * 0.6), p: "#14030a", m: "#14030a", t: mix(pal.fg, pal.fog, fog) };
  const outline = mix("#000000", pal.bg, 0.5);
  const lift = (side) => clamp(side === "L" ? Math.sin(step * Math.PI) : -Math.sin(step * Math.PI)) * 2.2;
  const legs = [{ x: 3, lift: lift("L"), foot: -1 }, { x: 10, lift: lift("R"), foot: 1 }];
  const px = (x, y, w, h, c, e = 0) => { const xa = Math.round(x0 + x * u - e), ya = Math.round(top + y * u - e), xb = Math.round(x0 + (x + w) * u + e), yb = Math.round(top + (y + h) * u + e); ctx.fillStyle = c; ctx.fillRect(xa, ya, xb - xa, yb - ya); };
  const pass = (outlinePass) => {
    const e = outlinePass ? Math.max(0.5, u * 0.55) : 0;
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < SPR_W; x++) {
      const ch = rows[y][x]; if (ch === ".") continue;
      px(x, y, 1, 1, outlinePass ? outline : col[ch], e);
    }
    for (const l of legs) {
      const h = LEG_ROWS - 1 - l.lift, c = outlinePass ? outline : col["#"];
      px(l.x, BODY_ROWS, 4, h, c, e);
      px(l.foot < 0 ? l.x - 1 : l.x, BODY_ROWS + h, 5, 1, c, e);
    }
  };
  if (u >= 2) pass(true);
  pass(false);
}

/* Küçük maskot: <canvas data-mascot="idle|run|roar|jump"> */
function mountMascot(cv, state = "idle", u = 3) {
  const ctx = cv.getContext("2d"), pal = () => PALS[cv.dataset.pal || document.documentElement.dataset.pal || "sis"];
  let t0 = performance.now(), raf = 0;
  const frame = (now) => {
    const view = document.documentElement.dataset.dino || "side", w = (view === "side" ? SIDE_W : SPR_W) * u + 4, h = (view === "side" ? SIDE_TOTAL : TOTAL_ROWS) * u + 8;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const t = (now - t0) / 1000, p = pal(); ctx.clearRect(0, 0, cv.width, cv.height);
    const st = cv.dataset.mascot || state;
    const jump = st === "jump" ? Math.abs(Math.sin(t * 3)) * 5 * u : st === "idle" ? (Math.sin(t * 2.2) * 0.5 + 0.5) * 0.6 * u : 0;
    drawDino(ctx, { cx: cv.width / 2, feetY: cv.height - 4 - jump, u, pal: p, step: st === "run" ? t * 4 : st === "jump" ? 0.5 : 0, open: st === "roar" ? 1 : 0, bob: st === "idle" ? 0.4 : 1, fog: 0 });
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
