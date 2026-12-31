import type { Db } from "../db";
import { time } from "../format";
import { givenNames, orderName, personKey, searchText } from "../league/names";
import { isGirls, pointsForPlace } from "../league/rules";
import type { Bracket, Discipline, Status } from "../league/types";
import { freeSlug, ImportError } from "./import";
import { recomputeSeason } from "./recompute";

export interface EventFields {
  season: number;
  kind: "liga" | "ofla";
  no: number;
  date: string;
  place: string;
}

async function ensureFree(db: Db, f: EventFields, except = 0) {
  const taken = await db.query("select 1 from events where season = $1::int and kind = $2 and no = $3::int and id <> $4::int", [f.season, f.kind, f.no, except]);
  if (taken.length) throw new ImportError("W tym sezonie są już zawody o tym numerze. Popraw tamte albo zmień numer.");
}

const ensureSeason = (db: Db, year: number) =>
  db.query("insert into seasons (year, name) values ($1::int, $2) on conflict do nothing", [year, `Liga MOZN ${year}`]);

/** Zawody bez wyników; pliki dokłada się później. */
export const createEvent = (db: Db, f: EventFields) =>
  db.tx(async (t) => {
    await ensureFree(t, f);
    await ensureSeason(t, f.season);
    const [row] = await t.query<{ id: number }>(
      "insert into events (season, kind, no, date, place) values ($1::int, $2, $3::int, $4::text::date, $5) returning id",
      [f.season, f.kind, f.no, f.date, f.place],
    );
    return row.id;
  });

export const updateEvent = (db: Db, id: number, f: EventFields, disciplines: Partial<Record<number, Discipline>>) =>
  db.tx(async (t) => {
    const [old] = await t.query<{ season: number; kind: string }>("select season, kind from events where id = $1::int for update", [id]);
    if (!old) throw new ImportError("Tych zawodów już nie ma.");
    await ensureFree(t, f, id);
    await ensureSeason(t, f.season);
    await t.query("update events set season = $2::int, kind = $3, no = $4::int, date = $5::text::date, place = $6 where id = $1::int", [
      id, f.season, f.kind, f.no, f.date, f.place,
    ]);
    for (const [group, discipline] of Object.entries(disciplines)) {
      await t.query("update races set discipline = $3 where event_id = $1::int and group_no = $2::int and discipline <> 'PSL'", [id, group, discipline]);
    }
    if (old.kind !== f.kind) {
      const rows = await t.query<{ id: number; place: number | null }>(
        "select x.id, x.place from results x join races r on r.id = x.race_id where r.event_id = $1::int",
        [id],
      );
      await t.query(
        "update results x set points = c.points from jsonb_to_recordset($1::text::jsonb) as c(id int, points int) where x.id = c.id",
        [JSON.stringify(rows.map((r) => ({ id: r.id, points: f.kind === "liga" ? pointsForPlace(r.place) : 0 })))],
      );
    }
    for (const s of new Set([old.season, f.season])) await recomputeSeason(t, s);
  });

/** Usuwa wyniki jednej grupy, np. po wgraniu złego pliku. */
export const deleteRace = (db: Db, eventId: number, group: number) =>
  db.tx(async (t) => {
    const rows = await t.query<{ season: number }>(
      "delete from races r using events e where e.id = r.event_id and r.event_id = $1::int and r.group_no = $2::int returning e.season",
      [eventId, group],
    );
    if (rows.length) await recomputeSeason(t, rows[0].season);
  });

interface Ranked {
  id: number;
  status: Status;
  place: number | null;
  total: number | null;
}

/** Miejsce z czasu: 1 + liczba szybszych; ten sam czas daje to samo miejsce. */
export const placeByTime = (rows: Ranked[], total: number) => 1 + rows.filter((r) => r.status === "OK" && r.total != null && r.total < total).length;

/** Czy miejsca w grupie wynikają z czasów. Nie dotyczy drabinek i wyników odtworzonych z rankingu. */
export function rankedByTime(rows: Ranked[]) {
  const ok = rows.filter((r) => r.status === "OK");
  return ok.every((r) => r.total != null && r.place === placeByTime(ok, r.total));
}

async function rerank(db: Db, raceId: number, league: boolean) {
  const rows = await db.query<Ranked>("select id, status, place, total from results where race_id = $1::int", [raceId]);
  for (const r of rows) {
    if (r.status !== "OK" || r.total == null) continue;
    const place = placeByTime(rows, r.total);
    // Punkty niezmienionych miejsc zostają, bo w zakończonych sezonach pochodzą z oficjalnych rankingów.
    if (place !== r.place) {
      await db.query("update results set place = $2::int, points = $3::int where id = $1::int", [r.id, place, league ? pointsForPlace(place) : 0]);
    }
  }
}

export interface ResultInput {
  name: string;
  birthYear: number;
  /** zgoda na założenie zawodnika, którego nie ma w bazie */
  isNew: boolean;
  clubId: number | null;
  bib: number | null;
  status: Status;
  place: number | null;
  run1: number | null;
  run2: number | null;
  total: number | null;
  note: string | null;
  /** przelicz miejsca całej grupy z czasów */
  rerank: boolean;
}

async function findAthlete(db: Db, input: ResultInput, girl: boolean) {
  const key = personKey(input.name);
  const [known] = await db.query<{ athlete_id: number }>(
    "select athlete_id from athlete_aliases where key = $1 and birth_year = $2::int and girl = $3::boolean",
    [key, input.birthYear, girl],
  );
  if (known) return known.athlete_id;
  if (!input.isNew) {
    throw new ImportError("Nie ma takiej osoby w bazie. Sprawdź nazwisko i rocznik albo zaznacz, że to nowy zawodnik.");
  }
  const given = givenNames((await db.query<{ name: string }>("select name from athletes")).map((r) => r.name));
  const [row] = await db.query<{ id: number }>(
    "insert into athletes (slug, name, birth_year, girl, search) values ($1, $2, $3::int, $4::boolean, $5) returning id",
    [await freeSlug(db, "athletes", input.name), orderName(input.name, given), input.birthYear, girl, searchText(input.name)],
  );
  await db.query("insert into athlete_aliases (key, birth_year, girl, athlete_id) values ($1, $2::int, $3::boolean, $4::int)", [
    key, input.birthYear, girl, row.id,
  ]);
  return row.id;
}

interface Target {
  race_id: number;
  group_no: number;
  event_id: number;
  season: number;
  kind: string;
}
interface Old extends Ranked {
  athlete_id: number;
  name: string;
  birth_year: number;
  run1: number | null;
  run2: number | null;
  points: number;
}

/** Zapisuje poprawiony wynik (`id`) albo dodaje nowy do wyścigu (`raceId`) i przelicza rankingi. */
export const saveResult = (db: Db, target: { id: number } | { raceId: number }, input: ResultInput) =>
  db.tx(async (t) => {
    const [race] = await t.query<Target>(
      `select r.id as race_id, r.group_no, r.event_id, e.season, e.kind from races r join events e on e.id = r.event_id
       where r.id = ${"id" in target ? "(select race_id from results where id = $1::int)" : "$1::int"} for update of r`,
      ["id" in target ? target.id : target.raceId],
    );
    if (!race) throw new ImportError("Tego wyniku już nie ma. Wróć do zawodów i wybierz go ponownie.");
    const old = "id" in target
      ? (await t.query<Old>(
          `select x.id, x.athlete_id, x.status, x.place, x.run1, x.run2, x.total, x.points, a.name, a.birth_year
           from results x join athletes a on a.id = x.athlete_id where x.id = $1::int`,
          [target.id],
        ))[0]
      : null;

    const same = old && personKey(old.name) === personKey(input.name) && old.birth_year === input.birthYear;
    const athlete = same ? old.athlete_id : await findAthlete(t, input, isGirls(race.group_no));
    const twice = await t.query("select 1 from results where race_id = $1::int and athlete_id = $2::int and id <> $3::int", [race.race_id, athlete, old?.id ?? 0]);
    if (twice.length) throw new ImportError("Ta osoba ma już wynik w tej grupie. Popraw tamten wynik.");

    const ok = input.status === "OK";
    const { run1, run2 } = input;
    let total = ok ? input.total : null;
    // Po zmianie przejazdu suma liczy się sama, chyba że ktoś poprawił też czas łączny.
    const runsChanged = run1 !== (old?.run1 ?? null) || run2 !== (old?.run2 ?? null);
    if (ok && run1 != null && (total == null || (runsChanged && total === old?.total))) total = run1 + (run2 ?? 0);
    if (ok && run1 != null && run2 != null && runsChanged && total !== run1 + run2) {
      throw new ImportError(`Suma przejazdów to ${time(run1 + run2)}, a czas łączny jest inny. Popraw przejazd albo wyczyść czas łączny.`);
    }
    if (ok && input.rerank && total == null) throw new ImportError("Podaj czas, bo miejsca liczą się z czasów.");
    if (ok && !input.rerank && !input.place) throw new ImportError("Podaj miejsce.");
    const place = !ok ? null : input.rerank ? (old?.place ?? null) : input.place;
    const league = race.kind === "liga";
    const points = old && place === old.place ? old.points : league ? pointsForPlace(place) : 0;
    const values = [athlete, input.clubId, input.bib, input.status, place, run1, run2, total, points, input.note];
    if (old) {
      await t.query(
        `update results set athlete_id = $2::int, club_id = $3::int, bib = $4::int, status = $5, place = $6::int, run1 = $7::int,
           run2 = $8::int, total = $9::int, points = $10::int, note = $11 where id = $1::int`,
        [old.id, ...values],
      );
    } else {
      await t.query(
        `insert into results (race_id, athlete_id, club_id, bib, status, place, run1, run2, total, points, note)
         values ($1::int, $2::int, $3::int, $4::int, $5, $6::int, $7::int, $8::int, $9::int, $10::int, $11)`,
        [race.race_id, ...values],
      );
    }
    if (old && athlete !== old.athlete_id) await relinkBracket(t, race.race_id, old.athlete_id, athlete);
    if (input.rerank) await rerank(t, race.race_id, league);
    await recomputeSeason(t, race.season);
    return { eventId: race.event_id, group: race.group_no };
  });

/** W drabince slalomu równoległego podmienia osobę, gdy wynik przypisano komuś innemu. */
async function relinkBracket(db: Db, raceId: number, from: number, to: number) {
  const [row] = await db.query<{ bracket: Bracket | null }>("select bracket from races where id = $1::int", [raceId]);
  if (!row?.bracket) return;
  const next = row.bracket.map((round) => round.map((s) => (s?.id === from ? { ...s, id: to } : s)));
  await db.query("update races set bracket = $2::text::jsonb where id = $1::int", [raceId, JSON.stringify(next)]);
}

export const deleteResult = (db: Db, id: number) =>
  db.tx(async (t) => {
    const [race] = await t.query<Target>(
      `select r.id as race_id, r.group_no, r.event_id, e.season, e.kind from results x join races r on r.id = x.race_id
       join events e on e.id = r.event_id where x.id = $1::int for update of r`,
      [id],
    );
    if (!race) throw new ImportError("Tego wyniku już nie ma.");
    const before = await t.query<Ranked>("select id, status, place, total from results where race_id = $1::int", [race.race_id]);
    await t.query("delete from results where id = $1::int", [id]);
    if (rankedByTime(before)) await rerank(t, race.race_id, race.kind === "liga");
    await recomputeSeason(t, race.season);
    return { eventId: race.event_id, group: race.group_no };
  });
