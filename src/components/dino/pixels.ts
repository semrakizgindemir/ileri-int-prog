/** Metin satırlarından (her '#' bir piksel) tek bir SVG path üretir. */
export function pathFrom(rows: string[], chars = "#e"): string {
  let d = "";
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (chars.includes(row[x]!)) d += `M${x} ${y}h1v1h-1z`;
    }
  });
  return d;
}

export function findCell(rows: string[], ch: string): { x: number; y: number } | null {
  for (let y = 0; y < rows.length; y++) {
    const x = rows[y]!.indexOf(ch);
    if (x >= 0) return { x, y };
  }
  return null;
}
