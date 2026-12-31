import type { Discipline } from "./types";

const POINTS = [
  100, 80, 60, 50, 45, 40, 36, 32, 29, 26, 24, 22, 20, 18, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1,
];

export const pointsForPlace = (place: number | null): number => (place ? (POINTS[place - 1] ?? 0) : 0);

/** Miejsce odpowiadające punktom (gdy znamy tylko punkty z oficjalnego rankingu). */
export const placeForPoints = (points: number): number | null => {
  const i = POINTS.indexOf(points);
  return i < 0 ? null : i + 1;
};

/** liczba rozegranych edycji → ile najlepszych startów się liczy */
type Limits = Record<number, number>;

export interface SeasonRules {
  /** grupy 5–12 (junior A–D) */
  older: { planned: number; limits: Limits };
  /** grupy 1–4 (junior E–F) */
  younger: { planned: number; limits: Limits };
}

const YOUNGER_7: Limits = { 7: 5, 6: 5, 5: 4, 4: 3, 3: 2 };
const OLDER_10: Limits = { 10: 7, 9: 6, 8: 6, 7: 5, 6: 4, 5: 3, 3: 2 };
const RULES_2026: SeasonRules = {
  older: { planned: 12, limits: { 12: 7, 11: 7, 10: 7, 9: 6, 8: 5, 7: 4, 6: 3, 3: 2 } },
  younger: { planned: 9, limits: { 9: 5, 8: 5, 7: 5, 6: 4, 5: 3, 4: 2, 3: 2 } },
};

/** Zasady przepisane z regulaminów poszczególnych sezonów (pkt 8 i 9). */
export const SEASON_RULES: Record<number, SeasonRules> = {
  2021: {
    older: { planned: 9, limits: { 10: 7, 9: 6, 8: 6, 7: 5, 6: 4, 5: 3, 3: 2 } },
    younger: { planned: 8, limits: { 9: 5, 8: 5, 7: 5, 6: 4, 5: 4, 4: 3, 3: 2 } },
  },
  2022: { older: { planned: 10, limits: OLDER_10 }, younger: { planned: 7, limits: YOUNGER_7 } },
  2023: { older: { planned: 10, limits: OLDER_10 }, younger: { planned: 7, limits: YOUNGER_7 } },
  2024: { older: { planned: 11, limits: { ...OLDER_10, 11: 7 } }, younger: { planned: 7, limits: YOUNGER_7 } },
  2025: { older: { planned: 10, limits: OLDER_10 }, younger: { planned: 8, limits: { ...YOUNGER_7, 8: 5 } } },
  2026: RULES_2026,
  2027: RULES_2026,
};

const LATEST = Math.max(...Object.keys(SEASON_RULES).map(Number));

export const rulesFor = (season: number): SeasonRules => SEASON_RULES[season] ?? SEASON_RULES[LATEST];

export const isSlalom = (d: Discipline): boolean => d === "SL" || d === "SL-KL";

/**
 * PDF nie podaje konkurencji. Domyślnie: dwa przejazdy = slalom (u najmłodszych kombi race), jeden = gigant.
 * Wyjątki, np. slalom w jednym przejeździe przy słabych warunkach, admin zaznacza ręcznie przy dodawaniu.
 */
export function defaultDiscipline(group: number, runs: number): Discipline {
  if (runs < 2) return "GS";
  return group <= 4 ? "KR" : group <= 6 ? "SL-KL" : "SL";
}

/** „Slalom gigant, slalom, slalom (kolanówki)” */
export function disciplineList(list: Discipline[]) {
  const text = list.map((d) => DISCIPLINES[d].toLowerCase()).join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Wybór admina: gigant albo konkurencja techniczna, która dla każdej grupy nazywa się inaczej. */
export type Variant = "gs" | "sl";
export const variantOf = (d: Discipline): Variant => (d === "GS" ? "gs" : "sl");
export const disciplineFor = (group: number, v: Variant): Discipline => defaultDiscipline(group, v === "gs" ? 1 : 2);

/** Numery grup jako przedziały: [1, 2, 3, 4, 7] → „1–4, 7” */
export function groupRanges(groups: number[]): string {
  const out: [number, number][] = [];
  for (const g of [...new Set(groups)].sort((a, b) => a - b)) {
    const last = out.at(-1);
    if (last && last[1] === g - 1) last[1] = g;
    else out.push([g, g]);
  }
  return out.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(", ");
}

/**
 * Ile najlepszych startów liczy się do generalki.
 * W trakcie sezonu obowiązuje limit z pełnego kalendarza; dopiero po zakończeniu
 * limit wynika z liczby faktycznie rozegranych edycji.
 */
export function bestOf(season: number, group: number, held: number, finished: boolean): number {
  const r = group <= 4 ? rulesFor(season).younger : rulesFor(season).older;
  const full = r.limits[r.planned];
  if (!finished) return full;
  return r.limits[held] ?? (held > r.planned ? full : Math.min(held, full));
}

/** Klasyfikacja slalomowa: 3/4, 3/3, 2/2. */
export const SL_BEST_OF = 3;

export const LETTERS = ["F", "E", "D", "C", "B", "A"];
export const GROUPS = Array.from({ length: 12 }, (_, i) => i + 1);
export const groupLetter = (g: number) => LETTERS[Math.ceil(g / 2) - 1];
/** „Junior C” */
export const junior = (g: number) => `Junior ${groupLetter(g)}`;
/** Roczniki kategorii w danym sezonie, np. 2027 i junior C → [2013, 2014]. */
export function groupYears(season: number, g: number): [number, number] {
  const i = Math.ceil(g / 2) - 1;
  const oldest = season - [8, 10, 12, 14, 16, 20][i];
  return [oldest, oldest + (i === 0 ? 2 : i === 5 ? 3 : 1)];
}
/** Kategoria rocznika w danym sezonie; null, gdy rocznik jest poza ligą. */
export function groupFor(season: number, birthYear: number, girl: boolean): number | null {
  const g = GROUPS.find((n) => {
    const [from, to] = groupYears(season, n);
    return isGirls(n) === girl && birthYear >= from && birthYear <= to;
  });
  return g ?? null;
}
export const groupCode = (g: number) => `K${String(g).padStart(2, "0")}`;
export const isGirls = (g: number) => g % 2 === 1;
export const groupName = (g: number) =>
  `${junior(g)}, ${isGirls(g) ? "dziewczęta" : "chłopcy"}`;

export const DISCIPLINES: Record<Discipline, string> = {
  GS: "Slalom gigant",
  SL: "Slalom",
  "SL-KL": "Slalom kolanówki",
  KR: "Kombi race",
  PSL: "Slalom równoległy",
};
