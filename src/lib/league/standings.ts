/** Liczenie klasyfikacji. Czyste funkcje bez bazy, sprawdzane z oficjalnymi rankingami. */

export interface Start {
  event: number;
  points: number;
  club: number | null;
}

export interface Tally {
  total: number;
  /** suma wszystkich startów, bez odrzucania */
  gross: number;
  counted: Start[];
}

export function tally(starts: Start[], best: number): Tally {
  // Przy równych punktach liczy się wcześniejsza edycja, żeby wynik był powtarzalny.
  const sorted = starts.filter((s) => s.points > 0).sort((a, b) => b.points - a.points || a.event - b.event);
  const counted = sorted.slice(0, best);
  const sum = (xs: Start[]) => xs.reduce((n, s) => n + s.points, 0);
  return { total: sum(counted), gross: sum(sorted), counted };
}

/** Miejsce każdego wiersza wśród tego samego rocznika i tej samej grupy. */
export function yearPlaces<T extends { athlete_id: number; group_no: number; birth_year: number; total: number }>(rows: T[]) {
  return new Map(
    rows.map((r) => [r.athlete_id, 1 + rows.filter((o) => o.group_no === r.group_no && o.birth_year === r.birth_year && o.total > r.total).length]),
  );
}

/** Miejsca ex aequo: 1, 2, 2, 4. */
export function rank<T>(rows: T[], score: (row: T) => number): (T & { place: number })[] {
  const sorted = [...rows].sort((a, b) => score(b) - score(a));
  let place = 0;
  return sorted.map((row, i) => {
    if (i === 0 || score(row) !== score(sorted[i - 1])) place = i + 1;
    return { ...row, place };
  });
}
