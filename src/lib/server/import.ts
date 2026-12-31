import type { Db } from "../db";
import { clubKey, editDistance, givenNames, orderName, personKey, searchText, slugify } from "../league/names";
import { parseResultsPdf } from "../league/parse-results";
import { defaultDiscipline, groupCode, groupRanges, isGirls, pointsForPlace } from "../league/rules";
import type { Course, Discipline, ParsedGroup, ParsedResult } from "../league/types";
import { recomputeSeason } from "./recompute";

export interface Candidate {
  id: number;
  name: string;
  birthYear: number;
  club: string | null;
}

export interface UnknownAthlete {
  /** stabilny klucz pola formularza */
  field: string;
  group: number;
  name: string;
  birthYear: number | null;
  club: string | null;
  candidates: Candidate[];
  /** id zawodnika, „new” albo „” (wymaga decyzji) */
  suggested: string;
}

export interface UnknownClub {
  field: string;
  name: string;
  candidates: { id: number; name: string }[];
  suggested: string;
}

export interface ImportGroup extends ParsedGroup {
  runs: number;
  uploadId: number;
  filename: string;
  gates: number | null;
  setter: string | null;
  courses: Course[];
}

export interface Preview {
  date: string | null;
  place: string | null;
  groups: ImportGroup[];
  warnings: string[];
  athletes: UnknownAthlete[];
  clubs: UnknownClub[];
}

const athleteField = (group: number, r: ParsedResult) => `a:${group}:${personKey(r.name)}:${r.birthYear ?? ""}`;
const clubField = (name: string) => `c:${clubKey(name)}`;

/** Zawody od sierpnia należą już do następnego sezonu. */
export const seasonOf = (date: string) => Number(date.slice(0, 4)) + (Number(date.slice(5, 7)) >= 8 ? 1 : 0);

interface Known {
  id: number;
  name: string;
  birth_year: number;
  girl: boolean;
  key: string;
  alias_year: number;
  club_id: number | null;
  club: string | null;
}

export async function preview(db: Db, uploadIds: number[]): Promise<Preview> {
  const uploads = await db.query<{ id: number; filename: string; data: Uint8Array }>(
    "select id, filename, data from uploads where id in (select value::int from json_array_elements_text($1::text::json)) order by id",
    [JSON.stringify(uploadIds)],
  );
  const out: Preview = { date: null, place: null, groups: [], warnings: [], athletes: [], clubs: [] };
  for (const u of uploads) {
    const p = await parseResultsPdf(new Uint8Array(u.data));
    out.date ??= p.date;
    out.place ??= p.place;
    if (p.date && out.date !== p.date) out.warnings.push(`${u.filename}: data ${p.date} inna niż w pozostałych plikach (${out.date}).`);
    if (!p.groups.length) out.warnings.push(`${u.filename}: nie znaleziono żadnych wyników.`);
    out.warnings.push(...p.warnings.map((w) => `${u.filename}: ${w}`));
    for (const g of p.groups) {
      if (g.group < 1 || g.group > 12) {
        out.warnings.push(`${u.filename}: grupa K${g.group} jest spoza ligi, pominięta.`);
        continue;
      }
      const size = (x: ParsedGroup) => x.results.filter((r) => r.place).length;
      const old = out.groups.find((x) => x.group === g.group);
      if (old) out.warnings.push(`${groupCode(g.group)} jest w dwóch plikach (${old.filename} i ${u.filename}). Użyty zostanie ten z większą liczbą wyników.`);
      if (old && size(old) >= size(g)) continue;
      out.groups = out.groups.filter((x) => x !== old);
      const runs = g.results.some((r) => r.run2 != null) ? 2 : 1;
      out.groups.push({ ...g, runs, uploadId: u.id, filename: u.filename, gates: p.gates, setter: p.setter, courses: p.courses });
    }
  }
  out.groups.sort((a, b) => a.group - b.group);
  if (!out.groups.length) return out;

  const { athleteFor, clubFor, people } = await loadKnown(db);
  const clubs = await db.query<{ id: number; name: string }>("select id, name from clubs");
  const seenClubs = new Set<string>();
  for (const g of out.groups) {
    const taken = new Set(g.results.map((r) => athleteFor(g.group, r)).filter(Boolean));
    for (const r of g.results) {
      if (r.club && !clubFor(r.club) && !seenClubs.has(clubKey(r.club))) {
        const key = clubKey(r.club);
        seenClubs.add(key);
        const candidates = clubs
          .map((c) => ({ ...c, key: clubKey(c.name) }))
          .map((c) => ({ ...c, d: c.key.includes(key) || key.includes(c.key) ? 0 : editDistance(c.key, key) }))
          .filter((c) => c.d <= 3)
          .sort((a, b) => a.d - b.d)
          .slice(0, 6);
        out.clubs.push({
          field: clubField(r.club),
          name: r.club,
          candidates: candidates.map(({ id, name }) => ({ id, name })),
          suggested: candidates.length ? String(candidates[0].id) : "new",
        });
      }
      if (athleteFor(g.group, r)) continue;
      const key = personKey(r.name);
      const club = r.club ? clubFor(r.club) : null;
      const best = new Map<number, Known & { d: number }>();
      for (const p of people) {
        if (p.girl !== isGirls(g.group) || taken.has(p.id)) continue;
        if (r.birthYear && Math.abs(p.birth_year - r.birthYear) > 1) continue;
        if (Math.abs(p.key.length - key.length) > 3) continue;
        const d = editDistance(p.key, key) + (r.birthYear ? Math.abs(p.birth_year - r.birthYear) : 0);
        if (d <= 3 && d < (best.get(p.id)?.d ?? 99)) best.set(p.id, { ...p, d });
      }
      const candidates = [...best.values()].sort((a, b) => a.d - b.d).slice(0, 5);
      const sure = candidates.find((c) => c.d <= 2 && ((club && c.club_id === club) || !r.birthYear));
      out.athletes.push({
        field: athleteField(g.group, r),
        group: g.group,
        name: r.name,
        birthYear: r.birthYear,
        club: r.club,
        candidates: candidates.map((c) => ({ id: c.id, name: c.name, birthYear: c.birth_year, club: c.club })),
        suggested: sure ? String(sure.id) : r.birthYear ? "new" : "",
      });
    }
  }
  return out;
}

async function loadKnown(db: Db) {
  const people = await db.query<Known>(
    `select a.id, a.name, a.birth_year, a.girl, k.key, k.birth_year as alias_year, l.club_id, c.name as club
     from athletes a
     join athlete_aliases k on k.athlete_id = a.id
     left join lateral (
       select x.club_id from results x join races r on r.id = x.race_id join events e on e.id = r.event_id
       where x.athlete_id = a.id and x.club_id is not null order by e.date desc limit 1
     ) l on true
     left join clubs c on c.id = l.club_id`,
  );
  const exact = new Map(people.map((p) => [`${p.key}|${p.alias_year}|${p.girl}`, p.id]));
  const byName = new Map<string, Set<number>>();
  const latest = new Map<string, Known>();
  for (const p of people) {
    const k = `${p.key}|${p.girl}`;
    byName.set(k, (byName.get(k) ?? new Set()).add(p.id));
    latest.set(k, p);
  }
  const clubRows = await db.query<{ key: string; club_id: number }>("select key, club_id from club_aliases");
  const clubs = new Map(clubRows.map((c) => [c.key, c.club_id]));
  const lastClub = new Map(people.map((p) => [p.id, p.club_id]));
  return {
    people,
    lastClub,
    clubFor: (name: string) => clubs.get(clubKey(name)) ?? null,
    athleteFor(group: number, r: ParsedResult): number | null {
      const key = personKey(r.name);
      if (r.birthYear) return exact.get(`${key}|${r.birthYear}|${isGirls(group)}`) ?? null;
      // Drabinka PSL nie podaje rocznika: wystarczy nazwisko, o ile jest jednoznaczne.
      const ids = byName.get(`${key}|${isGirls(group)}`);
      return ids?.size === 1 ? [...ids][0] : null;
    },
  };
}

export interface PublishInput {
  uploadIds: number[];
  /** zawody dodane wcześniej w panelu; wtedy sezon, numer, data i miejsce pochodzą z bazy */
  eventId?: number;
  season: number;
  kind: "liga" | "ofla";
  no: number;
  date: string;
  place: string;
  /** konkurencja wybrana dla numeru grupy; brak = domyślna z liczby przejazdów */
  disciplines: Partial<Record<number, Discipline>>;
  /** zgoda na zastąpienie grup, które ta edycja już ma */
  replace: boolean;
  /** decyzje z formularza: pole → id albo „new” */
  choices: Record<string, string>;
}

export class ImportError extends Error {}

export async function publish(db: Db, form: PublishInput): Promise<number> {
  let input = form;
  if (form.eventId) {
    const [event] = await db.query<Pick<PublishInput, "season" | "kind" | "no" | "date" | "place">>(
      "select season, kind, no, to_char(date, 'YYYY-MM-DD') as date, place from events where id = $1::int",
      [form.eventId],
    );
    if (!event) throw new ImportError("Tych zawodów już nie ma. Wróć do panelu i wybierz je ponownie.");
    input = { ...form, ...event };
  }
  const p = await preview(db, input.uploadIds);
  if (!p.groups.length) throw new ImportError("W plikach nie ma żadnych wyników do dodania.");
  const problem = p.athletes.find((a) => !(input.choices[a.field] ?? a.suggested) || (!a.birthYear && input.choices[a.field] === "new"));
  if (problem) throw new ImportError(`Wskaż zawodnika: ${problem.name} (${groupCode(problem.group)}).`);

  if (!input.replace) {
    const existing = await db.query<{ group_no: number }>(
      `select r.group_no from races r join events e on e.id = r.event_id
       where e.season = $1::int and e.kind = $2 and e.no = $3::int`,
      [input.season, input.kind, input.no],
    );
    const clash = existing.filter((r) => p.groups.some((g) => g.group === r.group_no));
    if (clash.length) {
      throw new ImportError(`Te zawody mają już wyniki grup ${groupRanges(clash.map((r) => r.group_no))}. Jeśli chcesz je zastąpić, zaznacz to pod wynikami.`);
    }
  }

  return db.tx(async (t) => {
    await t.query("insert into seasons (year, name) values ($1::int, $2) on conflict do nothing", [
      input.season,
      `Liga MOZN ${input.season}`,
    ]);

    const clubIds = new Map<string, number>();
    for (const c of p.clubs) {
      const choice = input.choices[c.field] ?? c.suggested;
      let id = Number(choice);
      if (choice === "new") {
        const [row] = await t.query<{ id: number }>("insert into clubs (slug, name, search) values ($1, $2, $3) returning id", [
          await freeSlug(t, "clubs", c.name),
          c.name,
          searchText(c.name),
        ]);
        id = row.id;
      }
      await t.query("insert into club_aliases (key, club_id) values ($1, $2::int) on conflict do nothing", [clubKey(c.name), id]);
      clubIds.set(clubKey(c.name), id);
    }

    const chosen = new Map<string, number>();
    const given = givenNames((await t.query<{ name: string }>("select name from athletes")).map((r) => r.name));
    for (const a of p.athletes) {
      const choice = input.choices[a.field] ?? a.suggested;
      const girl = isGirls(a.group);
      let id = Number(choice);
      if (choice === "new") {
        const [row] = await t.query<{ id: number }>(
          "insert into athletes (slug, name, birth_year, girl, search) values ($1, $2, $3::int, $4::boolean, $5) returning id",
          [await freeSlug(t, "athletes", a.name), orderName(a.name, given), a.birthYear, girl, searchText(a.name)],
        );
        id = row.id;
      }
      if (a.birthYear) {
        await t.query(
          "insert into athlete_aliases (key, birth_year, girl, athlete_id) values ($1, $2::int, $3::boolean, $4::int) on conflict do nothing",
          [personKey(a.name), a.birthYear, girl, id],
        );
      }
      chosen.set(a.field, id);
    }

    const [event] = await t.query<{ id: number }>(
      `insert into events (season, kind, no, date, place) values ($1::int, $2, $3::int, $4::text::date, $5)
       on conflict (season, kind, no) do update set date = excluded.date, place = excluded.place returning id`,
      [input.season, input.kind, input.no, input.date, input.place],
    );

    const { athleteFor, clubFor, lastClub } = await loadKnown(t);
    for (const g of p.groups) {
      const discipline: Discipline =
        g.kind === "bracket" ? "PSL" : (input.disciplines[g.group] ?? defaultDiscipline(g.group, g.runs));
      await t.query("delete from races where event_id = $1::int and group_no = $2::int", [event.id, g.group]);
      const [race] = await t.query<{ id: number }>(
        `insert into races (event_id, group_no, discipline, gates, setter, upload_id, courses)
         values ($1::int, $2::int, $3, $4::int, $5, $6::int, $7::text::jsonb) returning id`,
        [event.id, g.group, discipline, g.gates, g.setter, g.uploadId, JSON.stringify(g.courses)],
      );
      if (g.bracket) {
        const linked = g.bracket.map((round) =>
          round.map((s) => {
            const r = s && g.results.find((x) => x.name === s.name);
            const id = r && (chosen.get(athleteField(g.group, r)) ?? athleteFor(g.group, r));
            return s && id ? { ...s, id, name: null } : s;
          }),
        );
        await t.query("update races set bracket = $2::text::jsonb where id = $1::int", [race.id, JSON.stringify(linked)]);
      }
      const seen = new Set<number>();
      const rows = g.results.flatMap((r) => {
        const athlete = chosen.get(athleteField(g.group, r)) ?? athleteFor(g.group, r)!;
        if (seen.has(athlete)) return [];
        seen.add(athlete);
        const club = r.club ? (clubIds.get(clubKey(r.club)) ?? clubFor(r.club)) : (lastClub.get(athlete) ?? null);
        return [{
          race_id: race.id, athlete_id: athlete, club_id: club, bib: r.bib, status: r.status, place: r.place,
          run1: r.run1, run2: r.run2, total: r.total, note: r.note,
          points: input.kind === "liga" ? pointsForPlace(r.place) : 0,
        }];
      });
      await t.query(
        `insert into results (race_id, athlete_id, club_id, bib, status, place, run1, run2, total, points, note)
         select race_id, athlete_id, club_id, bib, status, place, run1, run2, total, points, note
         from jsonb_populate_recordset(null::results, $1::text::jsonb)`,
        [JSON.stringify(rows)],
      );
    }
    await recomputeSeason(t, input.season);
    return event.id;
  });
}

export async function freeSlug(db: Db, table: "clubs" | "athletes", name: string) {
  const base = slugify(name) || "bez-nazwy";
  const rows = await db.query<{ slug: string }>(`select slug from ${table} where slug = $1 or slug like $1 || '-%'`, [base]);
  const used = new Set(rows.map((r) => r.slug));
  let slug = base;
  for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
  return slug;
}
