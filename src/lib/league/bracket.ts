import type { Cell } from "./pdf";
import type { Bracket, BracketSide } from "./types";

/** Kolumny rund na wydruku i odległość miejsc od nagłówka (w punktach PDF). */
const COLUMNS = [
  { from: 0, to: 215, slots: Array.from({ length: 16 }, (_, i) => 22 + i * 25) },
  { from: 215, to: 420, slots: Array.from({ length: 8 }, (_, i) => 34 + i * 50) },
  { from: 420, to: 622, slots: Array.from({ length: 4 }, (_, i) => 59 + i * 100) },
  { from: 622, to: 900, slots: [109, 309, 372, 397] },
];
const OUT = [
  [/^(DNS|Nie wyst)/, "DNS"],
  [/^(DNF|Nie uko)/, "DNF"],
  [/^(DSQ|Zdyskw)/, "DSQ"],
] as const;

/** „+2.90” albo „+00:02.90” → setne sekundy */
const gapOf = (s: string) => {
  const m = s.match(/^\+(?:(\d+):)?(\d+)[.,](\d{2})/);
  return m ? +(m[1] ?? 0) * 6000 + +m[2] * 100 + +m[3] : null;
};

/** Drabinka z wydruku Vola: 1/8 (16 miejsc), 1/4 (8), 1/2 (4), finał i mały finał (po 2). */
export function parseBracket(cells: Cell[]): Bracket | null {
  const header = cells.find((c) => /^1\/8 fina/i.test(c.s))?.y;
  if (header == null) return null;
  const rounds = COLUMNS.map((col) =>
    col.slots.map((offset): BracketSide | null => {
      const texts = cells
        .filter((c) => c.x >= col.from && c.x < col.to && Math.abs(header - offset - c.y) <= 5)
        .sort((a, b) => a.x - b.x)
        .map((c) => c.s.trim());
      const isResult = (s: string) => /^(Zwycięzca|Mały finał|\+|\d)/.test(s) || OUT.some(([re]) => re.test(s));
      const name = texts.find((s) => s && !isResult(s));
      if (!name) return null;
      return {
        id: null,
        name,
        bib: Number(texts.find((s) => /^\d{1,3}$/.test(s))) || null,
        win: texts.includes("Zwycięzca"),
        out: OUT.find(([re]) => texts.some((s) => re.test(s)))?.[1] ?? null,
        gap: texts.map(gapOf).find((g) => g != null) ?? null,
      };
    }),
  );
  // Bez rywala organizator wpisuje tę samą osobę dwa razy.
  for (const round of rounds) {
    for (let i = 0; i < round.length; i += 2) if (round[i] && round[i]!.name === round[i + 1]?.name) round[i + 1] = null;
  }
  return rounds;
}
