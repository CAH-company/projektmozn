import { groupYears, isGirls, LETTERS } from "./league/rules";
import type { Category } from "./server/queries";

export type Gender = "w" | "dz" | "ch";
export interface Option {
  text: string;
  /** druga, mniejsza linia, np. roczniki */
  sub?: string;
  href: string;
  active: boolean;
  disabled?: boolean;
}

export const GENDERS: { id: Gender; text: string }[] = [
  { id: "w", text: "Wszyscy" },
  { id: "dz", text: "Dziewczęta" },
  { id: "ch", text: "Chłopcy" },
];
export const CATEGORIES: { id: Category; text: string }[] = [
  { id: "gen", text: "Generalka" },
  { id: "gs", text: "Gigant" },
  { id: "sl", text: "Slalom" },
];

type Value = string | string[] | undefined;
export const pickGender = (v: Value, fallback: Gender): Gender => GENDERS.find((g) => g.id === v)?.id ?? fallback;
export const pickCategory = (v: Value): Category => CATEGORIES.find((c) => c.id === v)?.id ?? "gen";

/** numery grup dla litery juniora i płci, np. („C”, „dz”) → [7] */
export function groupsOf(letter: string, gender: Gender): number[] {
  const girls = LETTERS.indexOf(letter) * 2 + 1;
  return gender === "dz" ? [girls] : gender === "ch" ? [girls + 1] : [girls, girls + 1];
}

export const genderOf = (group: number): Gender => (isGirls(group) ? "dz" : "ch");

/** „13–14” pod literą kategorii */
export const shortYears = (season: number, letter: string) => {
  const [from, to] = groupYears(season, groupsOf(letter, "dz")[0]);
  return `${String(from).slice(2)}–${String(to).slice(2)}`;
};
