import type { Discipline } from "../src/lib/league/types";

export interface EventDef {
  season: number;
  no: number;
  date: string;
  place: string;
  /** konkurencja w grupach 7–12, 5–6 i 1–4; null = grupa nie startowała */
  disciplines: [Discipline | null, Discipline | null, Discipline | null];
}

const e = (season: number, no: number, date: string, place: string, d: string): EventDef => ({
  season,
  no,
  date,
  place,
  disciplines: d.split("/").map((x) => (x === "-" ? null : x)) as EventDef["disciplines"],
});

/** Daty i konkurencje z legend oficjalnych rankingów (w PDF z wynikami konkurencji nie ma). */
export const EVENTS: EventDef[] = [
  e(2021, 1, "2021-01-29", "Jurgów Ski", "GS/GS/GS"),
  e(2021, 2, "2021-01-30", "Jurgów Ski", "SL/SL-KL/KR"),
  e(2021, 3, "2021-01-31", "Jurgów Ski", "GS/GS/GS"),
  e(2021, 4, "2021-02-05", "Suche Ski", "GS/GS/GS"),
  e(2021, 5, "2021-02-06", "Suche Ski", "SL/SL-KL/KR"),
  e(2021, 6, "2021-02-07", "Suche Ski", "GS/GS/GS"),
  e(2021, 7, "2021-03-12", "Czorsztyn-Ski", "SL/SL-KL/-"),
  e(2021, 8, "2021-03-13", "Czorsztyn-Ski", "PSL/PSL/KR"),
  e(2021, 9, "2021-03-14", "Czorsztyn-Ski", "GS/GS/GS"),

  e(2022, 1, "2022-01-10", "Czorsztyn-Ski", "GS/GS/GS"),
  e(2022, 2, "2022-01-11", "Czorsztyn-Ski", "GS/GS/GS"),
  e(2022, 3, "2022-02-06", "Suche Ski", "SL/SL-KL/-"),
  e(2022, 4, "2022-02-12", "Jurgów Ski", "SL/SL-KL/KR"),
  e(2022, 5, "2022-02-13", "Jurgów Ski", "GS/GS/GS"),
  e(2022, 6, "2022-02-26", "Litwinka (Grapa-Ski)", "-/-/KR"),
  e(2022, 7, "2022-02-27", "Litwinka (Grapa-Ski)", "GS/GS/GS"),
  e(2022, 8, "2022-03-03", "Rytro", "GS/GS/-"),
  e(2022, 9, "2022-03-11", "Czorsztyn-Ski", "SL/SL-KL/-"),
  e(2022, 10, "2022-03-12", "Czorsztyn-Ski", "GS/GS/GS"),

  e(2023, 1, "2023-01-20", "Suche Ski", "GS/GS/GS"),
  e(2023, 2, "2023-01-21", "Suche Ski", "GS/GS/GS"),
  e(2023, 3, "2023-01-22", "Suche Ski", "GS/GS/GS"),
  e(2023, 4, "2023-02-25", "Grapa-Ski", "GS/GS/GS"),
  e(2023, 5, "2023-02-26", "Grapa-Ski", "GS/GS/GS"),
  e(2023, 6, "2023-02-27", "Grapa-Ski", "SL/SL-KL/KR"),
  e(2023, 7, "2023-03-04", "Długa Polana", "SL/SL-KL/-"),
  e(2023, 8, "2023-03-05", "Długa Polana", "SL/SL-KL/-"),
  e(2023, 9, "2023-03-09", "Czorsztyn-Ski", "PSL/PSL/KR"),
  e(2023, 10, "2023-03-10", "Czorsztyn-Ski", "GS/GS/GS"),

  e(2024, 1, "2023-12-15", "Grapa-Ski", "GS/GS/GS"),
  e(2024, 2, "2024-01-08", "Suche Ski", "SL/SL-KL/-"),
  e(2024, 3, "2024-01-09", "Suche Ski", "SL/SL-KL/-"),
  e(2024, 4, "2024-01-27", "Grapa-Ski", "GS/GS/KR"),
  e(2024, 5, "2024-01-28", "Grapa-Ski", "GS/GS/GS"),
  e(2024, 6, "2024-01-29", "Grapa-Ski", "GS/GS/GS"),
  e(2024, 7, "2024-02-03", "Suche Ski", "SL/SL-KL/-"),
  e(2024, 8, "2024-02-04", "Suche Ski", "GS/GS/GS"),

  e(2025, 1, "2024-12-15", "Grapa-Ski", "GS/GS/GS"),
  e(2025, 2, "2025-01-07", "Grapa-Ski", "GS/GS/GS"),
  e(2025, 3, "2025-01-08", "Grapa-Ski", "GS/GS/GS"),
  e(2025, 4, "2025-02-08", "Czorsztyn-Ski", "GS/GS/-"),
  e(2025, 5, "2025-02-09", "Czorsztyn-Ski", "GS/GS/-"),
  e(2025, 6, "2025-02-15", "Grapa-Ski", "SL/SL-KL/KR"),
  e(2025, 7, "2025-02-16", "Grapa-Ski", "SL/SL-KL/GS"),
  e(2025, 8, "2025-03-01", "Czorsztyn-Ski", "GS/GS/GS"),
  e(2025, 9, "2025-03-02", "Czorsztyn-Ski", "PSL/PSL/KR"),
  e(2025, 10, "2025-03-08", "Suche Ski", "SL/SL-KL/GS"),

  e(2026, 1, "2025-12-20", "Grapa-Ski", "GS/GS/GS"),
  e(2026, 2, "2025-12-21", "Grapa-Ski", "GS/GS/GS"),
  e(2026, 3, "2026-01-10", "Jaworzyna Krynicka", "GS/GS/GS"),
  e(2026, 4, "2026-01-31", "Grapa-Ski", "GS/GS/KR"),
  e(2026, 5, "2026-02-01", "Grapa-Ski", "GS/GS/GS"),
  e(2026, 6, "2026-02-19", "Długa Polana", "SL/SL-KL/-"),
  e(2026, 7, "2026-02-20", "Długa Polana", "SL/SL-KL/-"),
  e(2026, 8, "2026-02-27", "Czorsztyn-Ski", "SL/SL-KL/-"),
  e(2026, 9, "2026-02-28", "Czorsztyn-Ski", "SL/SL-KL/GS"),
  e(2026, 10, "2026-03-01", "Czorsztyn-Ski", "PSL/PSL/KR"),
  e(2026, 11, "2026-03-06", "Czorsztyn-Ski", "GS/GS/GS"),
  e(2026, 12, "2026-03-07", "Czorsztyn-Ski", "GS/GS/GS"),

  // Sezon 2027 nie ma jeszcze oficjalnej legendy: konkurencja z liczby przejazdów (defaultDiscipline).
  e(2027, 1, "2026-12-19", "Grapa-Ski", "GS/SL-KL/GS"),
  e(2027, 2, "2026-12-20", "Grapa-Ski", "GS/SL-KL/GS"),
];
