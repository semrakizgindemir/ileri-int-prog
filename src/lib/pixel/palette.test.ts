import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PALS } from "./palette";

const css = readFileSync("src/app/globals.css", "utf8");
const block = (id: string) => css.match(new RegExp(`\\[data-palette="${id}"\\]\\s*\\{([^}]*)\\}`))?.[1] ?? "";
const tok = (b: string, name: string) => b.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1]?.toLowerCase();

describe("canvas paleti ↔ CSS token eşleşmesi", () => {
  for (const id of ["yagmur", "sis", "sonbahar"] as const) {
    it(`${id}: bg/surface/fg/muted/accent/line/zemin tokenlarla aynı`, () => {
      const b = block(id), p = PALS[id];
      expect(b, `${id} bloğu globals.css'te yok`).not.toBe("");
      expect(tok(b, "bg")).toBe(p.bg);
      expect(tok(b, "surface")).toBe(p.surface);
      expect(tok(b, "fg")).toBe(p.fg);
      expect(tok(b, "muted")).toBe(p.muted);
      expect(tok(b, "accent")).toBe(p.ember);
      expect(tok(b, "border")).toBe(p.line);
      expect(tok(b, "ground")).toBe(p.ground);
      expect(tok(b, "cactus")).toBe(p.tree);
    });
  }
  it("yaz: açık mod blokuyla aynı", () => {
    const b = css.match(/:root\[data-mode="light"\] \.ui \{([^}]*)\}/)?.[1] ?? "", p = PALS.yaz;
    expect([tok(b, "bg"), tok(b, "surface"), tok(b, "fg"), tok(b, "muted"), tok(b, "fill"), tok(b, "border"), tok(b, "ground"), tok(b, "cactus")]).toEqual([p.bg, p.surface, p.fg, p.muted, p.ember, p.line, p.ground, p.tree]);
  });
});
