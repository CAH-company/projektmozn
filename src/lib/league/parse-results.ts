import { between, readPages, toRows, type Cell } from "./pdf";
import { parseBracket } from "./bracket";
import type { Course, ParsedFile, ParsedGroup, ParsedResult, Status } from "./types";

const toIsoDate = (s: string) => {
  const m = s.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};

/** „00:38:35” (mm:ss:setne) albo „1:18,04” → setne sekundy */
export function parseTime(s: string): number | null {
  const m = s.match(/(\d+):(\d{2})[:,.](\d{2})/);
  return m ? +m[1] * 6000 + +m[2] * 100 + +m[3] : null;
}

/** W plikach OFLA kod grupy jest wspólny dla dziewcząt i chłopców; grupę wyznacza opis, np. „JUNIOR C Chłopcy”. */
function groupFromLabel(text: string): number | null {
  const letter = text.match(/JUNIOR(?:KA)? ([A-F])\b/i)?.[1].toUpperCase();
  if (!letter) return null;
  const girls = /Dziewcz|- K\b/i.test(text);
  return "FEDCBA".indexOf(letter) * 2 + (girls ? 1 : 2);
}

/** Nagłówek „Dane techniczne”: lewa kolumna to 1. przejazd, prawa 2. przejazd. */
export function parseCourses(rows: Cell[][]): Course[] {
  const value = (label: RegExp, from: number, to: number) => {
    const row = rows.find((r) => r.some((c) => label.test(c.s)));
    return row ? between(row, from, to) : "";
  };
  return [
    [100, 330],
    [420, 700],
  ]
    .map(([from, to]) => ({
      start: value(/^Czas startu/, from, to).match(/^0?(\d{1,2}:\d{2})/)?.[1] ?? null,
      gates: Number(value(/^Ilość bramek/, from, to).match(/^\d+/)?.[0]) || null,
      setter: value(/^Ustawiacz/, from, to) || null,
    }))
    .filter((c) => c.start || c.gates || c.setter);
}

type GroupFor = (n: number, kind: ParsedGroup["kind"]) => ParsedGroup;

export async function parseResultsPdf(data: Uint8Array): Promise<ParsedFile> {
  const file: ParsedFile = { place: null, date: null, gates: null, setter: null, courses: [], groups: [], warnings: [] };
  const groupFor: GroupFor = (n, kind) => {
    let g = file.groups.find((x) => x.group === n);
    if (!g) file.groups.push((g = { group: n, kind, label: null, declaredListed: null, declaredStarted: null, results: [] }));
    return g;
  };

  let group: ParsedGroup | null = null;
  let section: Status = "OK";
  const pages = await readPages(data);
  const isOfla = !!pages[0]?.some((c) => /FINAŁ LIG/i.test(c.s));

  for (const [index, cells] of pages.entries()) {
    if (cells.some((c) => /1\/8 fina/i.test(c.s) && c.x < 100) && cells.some((c) => /1\/4 fina/i.test(c.s) && c.x > 200)) {
      parseBracketPage(cells, file, groupFor);
      continue;
    }
    if (!cells.some((c) => c.s === "GRUPA:")) {
      file.warnings.push(`Strona ${index + 1}: nierozpoznany układ, pominięta.`);
      continue;
    }
    const rows = toRows(cells);
    if (!file.courses.length) file.courses = parseCourses(rows);
    for (const row of rows) {
      const text = row.map((c) => c.s).join(" ");

      if (!file.date && row[0].y > 772 && row[0].y < 795 && toIsoDate(text)) {
        file.date = toIsoDate(text);
        file.place = text.replace(/\d{2}\.\d{2}\.\d{4}/, "").trim() || null;
        continue;
      }

      const code = text.match(/GRUPA:\s*\p{L}*(\d+)/u);
      if (code) {
        group = isOfla ? null : groupFor(+code[1], "times");
        section = "OK";
        continue;
      }
      if (isOfla && !group) {
        const n = groupFromLabel(text);
        if (n) group = groupFor(n, "times");
      }
      if (!group) continue;
      if (/Wystartowało/.test(text)) {
        group.label ??= between(row, 60, 400) || null;
        group.declaredStarted ??= Number(text.match(/(\d+)\s+zawodnik/)?.[1]) || null;
        continue;
      }
      if (/Na liście/.test(text)) {
        group.declaredListed ??= Number(text.match(/(\d+)\s+zawodnik/)?.[1]) || null;
        continue;
      }
      const head = text.match(/(DNF|DSQ|DNS) - /);
      if (head) {
        section = head[1] as Status;
        continue;
      }
      const result = parseRow(row, section);
      if (!result) continue;
      if (!result.name) file.warnings.push(`K${group.group}: wiersz bez nazwiska („${text}”).`);
      group.results.push(result);
    }
  }

  file.gates = file.courses[0]?.gates ?? null;
  file.setter = file.courses[0]?.setter ?? null;
  file.groups.sort((a, b) => a.group - b.group);
  file.groups.forEach((g) => validate(g, file.warnings));
  return file;
}

function parseRow(row: Cell[], section: Status): ParsedResult | null {
  const year = between(row, 335, 362);
  const times = between(row, 362, 505);
  if (!/^(19|20)\d{2}$/.test(year) || !/\d:\d{2}|DN[FS]|DSQ/.test(times)) return null;

  const place = between(row, 0, 34).match(/(\d+)\./);
  const status: Status = place ? "OK" : section !== "OK" ? section : ((times.match(/DNF|DSQ|DNS/)?.[0] as Status) ?? "DNF");
  const gate = between(row, 455, 700).match(/bramka:+\s*(\d+)/);
  return {
    name: between(row, 66, 215),
    club: between(row, 215, 335) || null,
    birthYear: +year,
    bib: Number(between(row, 34, 66)) || null,
    status,
    place: place ? +place[1] : null,
    run1: parseTime(between(row, 362, 410)),
    run2: parseTime(between(row, 410, 455)),
    total: place ? parseTime(between(row, 455, 505)) : null,
    note: gate ? `bramka ${gate[1]}` : null,
  };
}

const ROUNDS = [
  { place: 9, from: 0, to: 215 },
  { place: 5, from: 215, to: 420 },
  { place: 3, from: 420, to: 622 },
  { place: 1, from: 622, to: 900 },
];

/**
 * Drabinka PSL (Vola): kolumny 1/8, 1/4, 1/2 i finał. Miejsce wynika z najdalszej rundy,
 * w której zawodnik się pojawił: 1–4 z finałów, 5 za ćwierćfinał, 9 za 1/8.
 */
function parseBracketPage(cells: Cell[], file: ParsedFile, groupFor: GroupFor) {
  const title = cells.map((c) => c.s.match(/^(?:Grupa |Wyniki )?K0?(\d{1,2})$/)).find(Boolean);
  if (!title) {
    file.warnings.push("Drabinka PSL bez oznaczenia grupy, pominięta.");
    return;
  }
  file.date ??= toIsoDate(cells.map((c) => c.s).join(" "));
  const group = groupFor(+title[1], "bracket");
  const smallFinalY = cells.find((c) => /Mały finał/i.test(c.s))?.y ?? -1;
  const headerY = cells.find((c) => /1\/8 fina/i.test(c.s))!.y;
  const body = cells.filter((c) => c.y < headerY - 5 && c.y > 45);

  const seen = new Map<string, ParsedResult>();
  for (const round of ROUNDS) {
    for (const row of toRows(body.filter((c) => c.x >= round.from && c.x < round.to), 4)) {
      const texts = row.map((c) => c.s);
      const name = texts.find((s) => /^\p{L}/u.test(s) && !/^(Zwycięzca|Zdyskw|Nie |DN[FS]|DSQ|Mały)/.test(s));
      if (!name) continue;
      let place = round.place;
      if (place === 1) place = (row[0].y < smallFinalY ? 3 : 1) + (texts.includes("Zwycięzca") ? 0 : 1);
      const bib = Number(texts.find((s) => /^\d{1,3}$/.test(s))) || seen.get(name)?.bib || null;
      seen.set(name, {
        name, club: null, birthYear: null, bib, status: "OK", place, run1: null, run2: null, total: null, note: null,
      });
    }
  }
  group.bracket = parseBracket(cells);
  group.results = [...seen.values()].sort((a, b) => a.place! - b.place!);
}

function validate(g: ParsedGroup, warnings: string[]) {
  const id = `K${String(g.group).padStart(2, "0")}`;
  const ranked = g.results.filter((r) => r.place);
  if (g.kind === "bracket") {
    const top = ranked.filter((r) => r.place! <= 4).map((r) => r.place).join(", ");
    if (top !== "1, 2, 3, 4") warnings.push(`${id}: niepełna drabinka PSL, sprawdź miejsca 1–4 (odczytane: ${top || "brak"}).`);
    return;
  }
  // Część plików jest drukowana bez listy DNS; wtedy musi zgadzać się liczba startujących.
  const started = g.results.filter((r) => r.status !== "DNS").length;
  if (g.declaredListed !== g.results.length && g.declaredStarted !== started) {
    warnings.push(`${id}: wystartowało ${g.declaredStarted ?? "?"} zawodników, odczytano ${started}.`);
  }
  for (const r of ranked) {
    if (r.total == null) {
      warnings.push(`${id}: ${r.name} bez czasu łącznego.`);
      continue;
    }
    const expected = 1 + ranked.filter((o) => o.total != null && o.total < r.total!).length;
    if (expected !== r.place) warnings.push(`${id}: ${r.name} ma miejsce ${r.place}, a z czasu wychodzi ${expected}.`);
  }
}
