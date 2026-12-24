import { getDocumentProxy } from "unpdf";

export interface Cell {
  x: number;
  y: number;
  s: string;
}

export async function readPages(data: Uint8Array): Promise<Cell[][]> {
  const doc = await getDocumentProxy(data, { verbosity: 0 });
  const pages: Cell[][] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const { items } = await (await doc.getPage(p)).getTextContent();
    const cells: Cell[] = [];
    for (const i of items) {
      if ("str" in i && i.str.trim()) cells.push({ x: i.transform[4], y: i.transform[5], s: i.str.trim() });
    }
    pages.push(cells);
  }
  return pages;
}

/** Skleja komórki w wiersze: ProSport zapisuje jeden wiersz na 2–3 minimalnie różnych wysokościach. */
export function toRows(cells: Cell[], tolerance = 5): Cell[][] {
  const rows: Cell[][] = [];
  for (const c of [...cells].sort((a, b) => b.y - a.y)) {
    const row = rows.at(-1);
    if (row && row[0].y - c.y <= tolerance) row.push(c);
    else rows.push([c]);
  }
  return rows.map((r) => r.sort((a, b) => a.x - b.x));
}

export const between = (row: Cell[], from: number, to: number) =>
  row
    .filter((c) => c.x >= from && c.x < to)
    .map((c) => c.s)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
