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
}

export interface ParsedFile {
  place: string | null;
  /** RRRR-MM-DD */
  date: string | null;
  gates: number | null;
  setter: string | null;
  groups: ParsedGroup[];
  warnings: string[];
}
