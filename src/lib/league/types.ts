export type Discipline = "GS" | "SL" | "SL-KL" | "KR" | "PSL";
export type Status = "OK" | "DNF" | "DSQ" | "DNS";

export interface ParsedResult {
  name: string;
  club: string | null;
  birthYear: number | null;
  bib: number | null;
  status: Status;
  place: number | null;
  /** czasy w setnych sekundy */
  run1: number | null;
  run2: number | null;
  total: number | null;
  note: string | null;
}

export interface ParsedGroup {
  group: number;
  kind: "times" | "bracket";
  label: string | null;
  /** wartość „Na liście” z PDF, do kontroli kompletności */
  declaredListed: number | null;
  /** wartość „Wystartowało” z PDF */
  declaredStarted: number | null;
  results: ParsedResult[];
  bracket?: Bracket | null;
}

/** Zawodnik w parze drabinki: w bazie jest id, a nazwisko tylko wtedy, gdy nie udało się go dopasować. */
export interface BracketSide {
  id: number | null;
  name: string | null;
  bib: number | null;
  win: boolean;
  out: "DNF" | "DSQ" | "DNS" | null;
  /** strata do rywala w setnych sekundy */
  gap: number | null;
}
/** Rundy 1/8, 1/4, 1/2 i finały; kolejne dwa miejsca to para, null = brak zawodnika. */
export type Bracket = (BracketSide | null)[][];

/** Trasa jednego przejazdu. */
export interface Course {
  /** godzina startu, np. „9:30” */
  start: string | null;
  gates: number | null;
  setter: string | null;
}

export interface ParsedFile {
  place: string | null;
  /** RRRR-MM-DD */
  date: string | null;
  gates: number | null;
  setter: string | null;
  courses: Course[];
  groups: ParsedGroup[];
  warnings: string[];
}
