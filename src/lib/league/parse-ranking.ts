import { between, readPages, toRows } from "./pdf";

export interface OfficialRow {
  group: number;
  place: number;
  name: string;
  club: string;
  birthYear: number;
  total: number;
  /** punkty w kolejnych edycjach, indeks 0 = I edycja */
  points: number[];
}

/** Oficjalny ranking indywidualny (generalka albo SL). */
export async function parseIndividualRanking(data: Uint8Array) {
  const rows: OfficialRow[] = [];
  const bestOf: Record<number, number> = {};
  const skipped: string[] = [];
  let group = 0;
  let extra = 0;
  for (const cells of await readPages(data)) {
    if (cells.some((c) => c.s === "Razem")) extra = 1;
    for (const row of toRows(cells)) {
      const text = row.map((c) => c.s).join(" ");
      const code = text.match(/GRUPA:\s*K(\d+)/);
      if (code) group = +code[1];
      const best = text.match(/(\d+) najlepszych start/);
      if (best) bestOf[group] = +best[1];
      const yearCell = row.find((c) => c.x > 270 && c.x < 300 && /^(19|20)\d{2}$/.test(c.s));
      if (!yearCell) continue;
      const place = between(row, 0, 36).match(/(\d+)\./);
      if (!place) {
        skipped.push(text);
        continue;
      }
      const nums = row
        .filter((c) => c.x > yearCell.x + 15)
        .flatMap((c) => c.s.split(/\s+/))
        .map(Number);
      rows.push({
        group,
        place: +place[1],
        name: between(row, 36, 158),
        club: between(row, 158, 270),
        birthYear: +yearCell.s,
        total: nums[0],
        points: nums.slice(1 + extra),
      });
    }
  }
  return { rows, bestOf, skipped };
}

export interface OfficialClubRow {
  place: number;
  club: string;
  total: number;
  /** suma w grupach K01…K12 (w rankingu SL: K05…K12) */
  groups: number[];
}

/** Oficjalny ranking klubowy, tabela łączna. */
export async function parseClubRanking(data: Uint8Array): Promise<OfficialClubRow[]> {
  const out: OfficialClubRow[] = [];
  for (const cells of await readPages(data)) {
    for (const row of toRows(cells, 4)) {
      const place = between(row, 0, 78).match(/(\d+)\./);
      const nums = row.filter((c) => c.x > 235).flatMap((c) => c.s.split(/\s+/)).map(Number);
      if (!place || (nums.length !== 13 && nums.length !== 9) || nums.some(Number.isNaN)) continue;
      out.push({ place: +place[1], club: between(row, 34, 235).replace(/^\d+\.\s*/, ""), total: nums[0], groups: nums.slice(1) });
    }
  }
  return out;
}
