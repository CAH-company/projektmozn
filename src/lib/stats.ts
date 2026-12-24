import type { Discipline, Status } from "./league/types";

export interface StartLike {
  kind: string;
  discipline: Discipline;
  status: Status;
  place: number | null;
  total: number | null;
  best: number | null;
  points: number;
}

/** strata do zwycięzcy w procentach jego czasu */
export const lossPct = (s: { total: number | null; best: number | null }) =>
  s.total == null || !s.best ? null : ((s.total - s.best) / s.best) * 100;

const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);

/** Statystyki z edycji ligi; OFLA i brak startu się nie liczą. */
export function summarize(all: StartLike[]) {
  const starts = all.filter((s) => s.kind === "liga" && s.status !== "DNS");
  const places = starts.flatMap((s) => (s.place ? [s.place] : []));
  const within = (from: number, to: number) => places.filter((p) => p >= from && p <= to).length;
  return {
    starts: starts.length,
    finished: places.length,
    finishRate: starts.length ? (places.length / starts.length) * 100 : null,
    avgPlace: mean(places),
    bestPlace: places.length ? Math.min(...places) : null,
    wins: within(1, 1),
    podiums: within(1, 3),
    avgLoss: mean(starts.flatMap((s) => lossPct(s) ?? [])),
    points: starts.reduce((n, s) => n + s.points, 0),
    spread: [
      { label: "1. miejsce", count: within(1, 1) },
      { label: "2.–3.", count: within(2, 3) },
      { label: "4.–10.", count: within(4, 10) },
      { label: "11.–30.", count: within(11, 30) },
      { label: "Poza 30", count: within(31, Infinity) },
      { label: "Nieukończone", count: starts.length - places.length },
    ],
  };
}
