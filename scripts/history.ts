/** Składa sezony 2021–2027 z pobranych PDF-ów w jeden spójny zbiór (bez bazy). */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { clubKey, editDistance, personKey } from "../src/lib/league/names";
import { parseIndividualRanking, type OfficialRow } from "../src/lib/league/parse-ranking";
import { parseResultsPdf } from "../src/lib/league/parse-results";
import { isGirls, placeForPoints, pointsForPlace } from "../src/lib/league/rules";
import type { Course, Discipline, ParsedResult } from "../src/lib/league/types";
import { EVENTS } from "./events";

const DIR = "data/pdf";

const OFLA_FILES: { season: number; file: string; url: string; place: string }[] = [
  { season: 2022, file: "2022-ofla14", url: "2022/wyniki/ofla14.pdf", place: "Czorsztyn-Ski" },
  { season: 2022, file: "2022-ofla56", url: "2022/wyniki/ofla56.pdf", place: "Czorsztyn-Ski" },
  { season: 2022, file: "2022-ofla712", url: "2022/wyniki/ofla712.pdf", place: "Czorsztyn-Ski" },
  { season: 2023, file: "2023-ofla", url: "2023/ofla/w/ofla.pdf", place: "Grapa-Ski" },
  { season: 2024, file: "2024-ofla", url: "2025/ofla2024.pdf", place: "Grapa-Ski" },
  { season: 2025, file: "2025-ofla", url: "2025/w712ofla.pdf", place: "Suche Ski" },
  { season: 2026, file: "2026-ofla", url: "2026/ofla2026.pdf", place: "Czorsztyn-Ski" },
];

/** Warianty nazwisk potwierdzone oficjalnym rankingiem („wariant|rocznik” → właściwy klucz). Dane osobowe, więc poza repo. */
const PERSON_ALIASES: Record<string, string> = existsSync("data/person-aliases.json")
  ? JSON.parse(readFileSync("data/person-aliases.json", "utf8"))
  : {};
export const RANKING_FILES: Record<number, { general: string; slalom: string; club: string; clubSlalom: string }> = {
  2021: { general: "ri9", slalom: "risl3", club: "rk9", clubSlalom: "rksl3" },
  2022: { general: "ri10", slalom: "risl3", club: "rk10", clubSlalom: "rksl3" },
  2023: { general: "ri2", slalom: "risl1", club: "rk2", clubSlalom: "rksl1" },
  2024: { general: "ri1", slalom: "ri1sl", club: "rk1", clubSlalom: "rk1sl" },
  2025: { general: "ri1", slalom: "ri1sl", club: "rk1", clubSlalom: "rk1sl" },
  2026: { general: "ri1", slalom: "risl", club: "rk1", clubSlalom: "rksl" },
};

export const read = (season: number, file: string) => new Uint8Array(readFileSync(`${DIR}/${season}/${file}.pdf`));

/** Warianty nazw tego samego klubu, których nie łączy sam klucz. */
const CLUB_GROUPS: [string, string][] = [
  ["tatraskiacademy", "tatraskiaacdemy"],
  ["fundacjapotworyklub", "fundacjapotworyklubspo klubsportowypotwory potworyklubsportowy"],
  ["snptt1907zakopane", "snptt1907 snptt kssnptt1907"],
  ["frajdazakopane", "ksfrajda ksfrajdazakopane"],
  ["bebenekracinggroup", "brgbebenekracing"],
  ["cracowskiclub", "csccracowskiclub"],
  ["ksbialyslad", "bialyslad ksbialysladzakopane"],
  ["knmagurapp", "knmagura knmagurappgorlice"],
  ["kslivebielskobiala", "kslive"],
  ["skitomocentrum", "skitomo skitomocentrumnarciars"],
  ["mksskrzyczneszczyrk", "mksskrzyczne"],
  ["srsczantoria", "srsczantoriaustron"],
  ["uks28kielce", "ukskielce28"],
  ["kswielkopolskasn", "kswielkopolskaszkola wielkopolskasn wielkopolskaszkolanarci"],
  ["mitanskizakopane", "mitanskiraceteamkid"],
  ["majerczykskiraceteam", "majerczykskirace"],
  ["niezrzeszeni", "niezrzeszona niezrzeszony niezrzezony"],
  ["uksalfa", "uksalfawilkowice"],
  ["ksknliderkrakow", "knlider"],
  ["ksazszakopane", "azszakopane"],
  ["kssportup", "sportup"],
  ["piramidionskiclub", "piramidionski"],
  ["ukssp6przemysl", "ukssrsp6przemysl"],
  ["zywieckiklubnarciarski", "zywieckiklub"],
  ["tntksn", "tnt"],
  ["klubnarciarskimalecich", "maleciche"],
];
export const CLUB_ALIASES: Record<string, string> = Object.fromEntries(CLUB_GROUPS.flatMap(([to, from]) => from.split(" ").map((k) => [k, to])));

export interface Result extends ParsedResult {
  athlete: Athlete;
  clubKey: string | null;
  points: number;
}
export interface Race {
  kind: "liga" | "ofla";
  date: string;
  place: string;
  setter: string | null;
  season: number;
  no: number;
  group: number;
  discipline: Discipline;
  gates: number | null;
  courses: Course[];
  source: string | null;
  /** true = brak pliku z czasami, miejsca odtworzone z punktów w oficjalnym rankingu */
  fromRanking: boolean;
  results: Result[];
}
export interface Athlete {
  id: number;
  names: Map<string, number>;
  years: Map<number, number>;
  keys: Set<string>;
  girl: boolean;
  clubs: Set<string>;
  races: Set<string>;
}

const bump = <K>(m: Map<K, number>, k: K, n = 1) => m.set(k, (m.get(k) ?? 0) + n);
export const top = <K>(m: Map<K, number>): K => [...m].sort((a, b) => b[1] - a[1])[0][0];

/** Numer edycji z nazwy pliku: w10ed712, w9edpsl, a w 2021 też w5712, w14, w714 (IX edycja). */
function editionOf(season: number, file: string, date: string | null): number | null {
  if (season === 2021) {
    if (file === "psl2021") return 8;
    return EVENTS.find((e) => e.season === 2021 && e.date === date)?.no ?? null;
  }
  const m = file.match(/^w(\d+)ed/);
  return m ? +m[1] : null;
}

export async function loadHistory() {
  const races = new Map<string, Race>();
  const warnings: string[] = [];
  const clubNames = new Map<string, Map<string, number>>();
  const official = new Map<number, OfficialRow[]>();

  const clubOf = (name: string | null) => {
    if (!name) return null;
    const raw = clubKey(name);
    const key = CLUB_ALIASES[raw] ?? raw;
    if (!key) return null;
    bump(clubNames.get(key) ?? clubNames.set(key, new Map()).get(key)!, name);
    return key;
  };

  type Raw = Omit<Race, "results"> & { rows: (ParsedResult & { clubKey: string | null })[] };
  const raw: Raw[] = [];

  for (const season of readdirSync(DIR).map(Number)) {
    for (const f of readdirSync(`${DIR}/${season}`).filter((x) => /^(w|psl).*\.pdf$/.test(x))) {
      const file = f.replace(".pdf", "");
      const parsed = await parseResultsPdf(read(season, file));
      const no = editionOf(season, file, parsed.date);
      const event = EVENTS.find((x) => x.season === season && x.no === no);
      if (!event) {
        warnings.push(`${season}/${f}: nie znam edycji`);
        continue;
      }
      for (const g of parsed.groups) {
        if (g.group > 12 || g.kind === "bracket") continue;
        const key = `${season}-${event.no}-${g.group}`;
        // Ta sama grupa bywa w dwóch plikach (czasem raz pusta): zostaje pełniejsza.
        const finishers = g.results.filter((r) => r.place).length;
        if (races.has(key)) {
          const old = raw.find((r) => `${r.season}-${r.no}-${r.group}` === key)!;
          if (old.rows.filter((r) => r.place).length >= finishers) continue;
          raw.splice(raw.indexOf(old), 1);
        }
        const discipline = event.disciplines[g.group >= 7 ? 0 : g.group >= 5 ? 1 : 2];
        if (!discipline) {
          warnings.push(`${key}: wyniki grupy, która nie miała startować (${f})`);
          continue;
        }
        const sub = season <= 2022 ? "wyniki/" : "";
        races.set(key, null as unknown as Race);
        raw.push({
          kind: "liga", date: event.date, place: event.place, setter: parsed.setter,
          season, no: event.no, group: g.group, discipline, gates: parsed.gates, courses: parsed.courses, fromRanking: false,
          source: `https://www.mozn.pl/${season}/${sub}${f}`,
          rows: g.results.map((r) => ({ ...r, clubKey: clubOf(r.club) })),
        });
      }
    }

    // Edycje bez pliku z czasami i drabinki PSL (bez klubów): bierzemy punkty z oficjalnego rankingu.
    const files = RANKING_FILES[season];
    if (!files || !existsSync(`${DIR}/${season}/${files.general}.pdf`)) continue;
    const { rows } = await parseIndividualRanking(read(season, files.general));
    official.set(season, rows);
    for (const event of EVENTS.filter((x) => x.season === season)) {
      for (let group = 1; group <= 12; group++) {
        const discipline = event.disciplines[group >= 7 ? 0 : group >= 5 ? 1 : 2];
        const key = `${season}-${event.no}-${group}`;
        if (!discipline || races.has(key)) continue;
        const scored = rows.filter((r) => r.group === group && r.points[event.no - 1] > 0);
        if (!scored.length) {
          warnings.push(`${key} (${discipline}): brak wyników i brak punktów w rankingu`);
          continue;
        }
        raw.push({
          kind: "liga", date: event.date, place: event.place, setter: null,
          season, no: event.no, group, discipline, gates: null, courses: [], fromRanking: true, source: null,
          rows: scored.map((r) => ({
            name: r.name, club: r.club, clubKey: clubOf(r.club), birthYear: r.birthYear, bib: null, status: "OK",
            place: placeForPoints(r.points[event.no - 1]), run1: null, run2: null, total: null, note: null,
          })),
        });
      }
    }
  }

  for (const f of OFLA_FILES) {
    const parsed = await parseResultsPdf(new Uint8Array(readFileSync(`data/ofla/${f.file}.pdf`)));
    warnings.push(...parsed.warnings.map((w) => `${f.file}: ${w}`));
    for (const g of parsed.groups) {
      raw.push({
        kind: "ofla", date: parsed.date!, place: f.place, setter: parsed.setter,
        season: f.season, no: 1, group: g.group, discipline: "GS", gates: parsed.gates, courses: parsed.courses, fromRanking: false,
        source: `https://www.mozn.pl/${f.url}`,
        rows: g.results.map((r) => ({ ...r, clubKey: clubOf(r.club) })),
      });
    }
  }

  // --- zawodnicy: najpierw identyczny klucz i rocznik, potem ostrożne łączenie literówek
  const people = new Map<string, Athlete>();
  let nextId = 1;
  const linked = raw.map((race) => ({
    race,
    athletes: race.rows.map((r) => {
      const girl = isGirls(race.group);
      const own = personKey(r.name);
      const key = PERSON_ALIASES[`${own}|${r.birthYear}`] ?? own;
      const id = `${key}|${r.birthYear}|${girl}`;
      let a = people.get(id);
      if (!a) {
        a = { id: nextId++, names: new Map(), years: new Map(), keys: new Set([key, own]), girl, clubs: new Set(), races: new Set() };
        people.set(id, a);
      }
      a.keys.add(own);
      bump(a.names, r.name.replace(/\s*\b(19|20)\d{2}\b/, "").trim());
      bump(a.years, r.birthYear!);
      if (r.clubKey) a.clubs.add(r.clubKey);
      a.races.add(`${race.kind}-${race.season}-${race.no}`);
      return a;
    }),
  }));

  const merged = new Map<Athlete, Athlete>();
  const resolve = (a: Athlete): Athlete => (merged.has(a) ? resolve(merged.get(a)!) : a);
  const merges: string[] = [];
  const suspects: string[] = [];
  const list = [...people.values()].sort((a, b) => b.races.size - a.races.size);
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = resolve(list[i]);
      const b = resolve(list[j]);
      if (a === b || a.girl !== b.girl) continue;
      const [ka, kb] = [[...a.keys][0], [...b.keys][0]];
      if (Math.abs(ka.length - kb.length) > 2) continue;
      const years = Math.abs(top(a.years) - top(b.years));
      if (years > 1) continue;
      const distance = ka === kb ? 0 : editDistance(ka, kb);
      // Ta sama osoba nie może wystąpić dwa razy w jednych zawodach (chroni bliźnięta i rodzeństwo).
      if (distance + years > 2 || distance + years === 0 || [...a.races].some((r) => b.races.has(r))) continue;
      const sameClub = [...a.clubs].some((c) => b.clubs.has(c));
      const line = `${top(a.names)} ${top(a.years)} (${a.races.size}) ~ ${top(b.names)} ${top(b.years)} (${b.races.size}) [${[...b.clubs]}]`;
      if (sameClub) {
        merged.set(b, a);
        b.names.forEach((n, k) => bump(a.names, k, n));
        b.years.forEach((n, k) => bump(a.years, k, n));
        b.keys.forEach((k) => a.keys.add(k));
        b.clubs.forEach((c) => a.clubs.add(c));
        b.races.forEach((r) => a.races.add(r));
        merges.push(line);
      } else suspects.push(line);
    }
  }

  for (const { race, athletes } of linked) {
    const { rows, ...meta } = race;
    races.set(`${race.kind === "ofla" ? "ofla-" : ""}${race.season}-${race.no}-${race.group}`, {
      ...meta,
      results: rows.map((r, i) => ({ ...r, athlete: resolve(athletes[i]), points: race.kind === "liga" ? pointsForPlace(r.place) : 0 })),
    });
  }
  const athletes = [...new Set(list.map(resolve))];
  const unmatched = applyOfficialPoints([...races.values()].filter((r) => r.kind === "liga"), official);
  return { unmatched, races: [...races.values()], athletes, clubNames, official, warnings, merges, suspects };
}

/**
 * W zakończonych sezonach obowiązują punkty z oficjalnego rankingu. Różnią się od „miejsce → punkty”,
 * bo zawodnicy bez opłaconego kodu startowego dostawali 0 pkt (a w latach 2022–2024 nie zabierali punktów innym).
 */
function applyOfficialPoints(races: Race[], official: Map<number, OfficialRow[]>) {
  const unmatched: string[] = [];
  for (const [season, rows] of official) {
    for (let group = 1; group <= 12; group++) {
      const mine = races.filter((r) => r.season === season && r.group === group);
      const byAthlete = new Map<Athlete, { no: number; result: Result }[]>();
      for (const race of mine) {
        for (const result of race.results) {
          byAthlete.set(result.athlete, [...(byAthlete.get(result.athlete) ?? []), { no: race.no, result }]);
        }
      }
      const free = new Map(byAthlete);
      const assign = (a: Athlete, points: number[]) => {
        for (const { no, result } of byAthlete.get(a)!) result.points = points[no - 1] ?? 0;
        free.delete(a);
      };
      const left: OfficialRow[] = [];
      for (const o of rows.filter((r) => r.group === group)) {
        const key = personKey(o.name);
        const hit = [...byAthlete.keys()].filter((a) => a.keys.has(key));
        const exact = hit.find((a) => a.years.has(o.birthYear)) ?? hit[0];
        if (exact) {
          // Ten sam zawodnik bywa w rankingu w dwóch wierszach (literówka): punkty się sumują.
          if (free.has(exact)) assign(exact, o.points);
          else for (const { no, result } of byAthlete.get(exact)!) result.points ||= o.points[no - 1] ?? 0;
        } else left.push(o);
      }
      for (const o of left) {
        const words = new Set(personKey(o.name).split(" "));
        const same = [...free].filter(
          ([a, starts]) =>
            [...a.keys].some((k) => k.split(" ").some((w) => words.has(w)) || editDistance(k, personKey(o.name)) <= 2) &&
            starts.some((s) => o.points[s.no - 1] > 0 && s.result.place),
        );
        if (same.length === 1) assign(same[0][0], o.points);
        else unmatched.push(`${season} K${group} ${o.name} ${o.club} ${o.total} (kandydaci: ${same.map(([a]) => top(a.names))})`);
      }
      for (const starts of free.values()) for (const s of starts) s.result.points = 0;
      // Punkty z rankingu, które nie trafiły do żadnego wyniku = nierozpoznany wariant nazwiska.
      for (const o of rows.filter((r) => r.group === group)) {
        const key = personKey(o.name);
        const own = [...byAthlete].filter(([a]) => a.keys.has(key)).flatMap(([, s]) => s);
        o.points.forEach((p, i) => {
          const race = mine.find((r) => r.no === i + 1);
          if (!p || !race || !own.length || own.some((s) => s.no === i + 1 && s.result.points)) return;
          const words = key.split(" ");
          const alt = race.results.filter((x) => !x.points && x.place && [...x.athlete.keys].some((k) => k.split(" ").some((w) => words.includes(w))));
          unmatched.push(`${season} K${group} ed.${i + 1} ${o.name} ${p} pkt; w wynikach może: ${alt.map((x) => `${x.name} ${x.birthYear} m.${x.place}`)}`);
        });
      }
    }
  }
  return unmatched;
}
