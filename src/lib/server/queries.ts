import { cache } from "react";
import { query } from "../db";
import { searchText } from "../league/names";
import type { Bracket, Course, Discipline, Status } from "../league/types";

export type Category = "gen" | "sl" | "gs";
export type EventKind = "liga" | "ofla";

export interface Season {
  year: number;
  name: string;
  finished: boolean;
}
/** Sezony widoczne na stronie: tylko te, które mają już wyniki. */
export const getSeasons = cache(() =>
  query<Season>(
    `select year, name, finished from seasons s
     where exists (select 1 from events e join races r on r.event_id = e.id where e.season = s.year) order by year desc`,
  ),
);
/** Wszystkie sezony, także z samymi zapowiedzianymi zawodami (panel). */
export const getAllSeasons = () => query<Season>("select year, name, finished from seasons order by year desc");

export interface EventRow {
  id: number;
  season: number;
  kind: EventKind;
  no: number;
  date: string;
  place: string;
  disciplines: Discipline[];
  starters: number;
}
const EVENT = `select e.id, e.season, e.kind, e.no, to_char(e.date, 'YYYY-MM-DD') as date, e.place,
    coalesce((select json_agg(distinct r.discipline) from races r where r.event_id = e.id), '[]'::json) as disciplines,
    (select count(*)::int from results x join races r on r.id = x.race_id where r.event_id = e.id and x.status <> 'DNS') as starters
  from events e`;

export const getEvents = (season: number) => query<EventRow>(`${EVENT} where e.season = $1::int order by e.date desc, e.no desc`, [season]);
export const getEvent = cache(async (id: number) => (await query<EventRow>(`${EVENT} where e.id = $1::int`, [id]))[0] ?? null);
export const getLatestEvent = async () =>
  (await query<EventRow>(`${EVENT} where e.kind = 'liga' and exists (select 1 from races r where r.event_id = e.id) order by e.date desc limit 1`))[0] ?? null;

export interface RaceRow {
  id: number;
  group_no: number;
  discipline: Discipline;
  gates: number | null;
  setter: string | null;
  courses: Course[];
  /** liczba przejazdów według czasów w wynikach */
  runs: number;
  source_url: string | null;
  from_ranking: boolean;
  /** plik, z którego pochodzą wyniki; null przy imporcie historii */
  upload_id: number | null;
  filename: string | null;
  results: number;
}
export const getRaces = (eventId: number) =>
  query<RaceRow>(
    `select id, group_no, discipline, gates, setter, courses, source_url, from_ranking, upload_id,
       (select u.filename from uploads u where u.id = races.upload_id) as filename,
       (select count(*)::int from results x where x.race_id = races.id) as results,
       case when exists (select 1 from results x where x.race_id = races.id and x.run2 is not null) then 2 else 1 end as runs
     from races where event_id = $1::int order by group_no`,
    [eventId],
  );

/** Drabinki wyścigów z nazwiskami z profili zawodników. */
export async function getBrackets(raceIds: number[]) {
  const rows = await query<{ id: number; bracket: Bracket }>(
    "select id, bracket from races where bracket is not null and id in (select value::int from json_array_elements_text($1::text::json))",
    [JSON.stringify(raceIds)],
  );
  const ids = [...new Set(rows.flatMap((r) => r.bracket.flat().flatMap((s) => s?.id ?? [])))];
  if (!rows.length) return new Map<number, never>();
  const people = await query<{ id: number; name: string; slug: string }>(
    "select id, name, slug from athletes where id in (select value::int from json_array_elements_text($1::text::json))",
    [JSON.stringify(ids)],
  );
  const byId = new Map(people.map((p) => [p.id, p]));
  return new Map(
    rows.map((r) => [
      r.id,
      r.bracket.map((round) =>
        round.map((s) => {
          if (!s) return null;
          const { id, ...rest } = s;
          const p = id ? byId.get(id) : null;
          return { ...rest, name: p?.name ?? s.name ?? "zawodnik usunięty", slug: p?.slug ?? null };
        }),
      ),
    ]),
  );
}

export interface ResultRow {
  group_no: number;
  athlete: string;
  slug: string;
  birth_year: number;
  club: string | null;
  club_slug: string | null;
  bib: number | null;
  status: Status;
  place: number | null;
  run1: number | null;
  run2: number | null;
  total: number | null;
  points: number;
  note: string | null;
}
export const getResults = (raceIds: number[]) =>
  query<ResultRow>(
    `select r.group_no, a.name as athlete, a.slug, a.birth_year, c.name as club, c.slug as club_slug,
       x.bib, x.status, x.place, x.run1, x.run2, x.total, x.points, x.note
     from results x join races r on r.id = x.race_id join athletes a on a.id = x.athlete_id left join clubs c on c.id = x.club_id
     where x.race_id in (select value::int from json_array_elements_text($1::text::json))
     order by x.place nulls last, case x.status when 'DNF' then 1 when 'DSQ' then 2 else 3 end, x.bib, a.name`,
    [JSON.stringify(raceIds)],
  );

/** Wynik do poprawienia w panelu, razem z identyfikatorami. */
export interface EditableResult extends ResultRow {
  id: number;
  race_id: number;
  event_id: number;
  club_id: number | null;
}
const EDITABLE = `select x.id, x.race_id, r.event_id, x.club_id, r.group_no, a.name as athlete, a.slug, a.birth_year,
    c.name as club, c.slug as club_slug, x.bib, x.status, x.place, x.run1, x.run2, x.total, x.points, x.note
  from results x join races r on r.id = x.race_id join athletes a on a.id = x.athlete_id left join clubs c on c.id = x.club_id`;
export const getEditableResults = (raceId: number) =>
  query<EditableResult>(`${EDITABLE} where x.race_id = $1::int order by x.place nulls last, x.status, x.bib, a.name`, [raceId]);
export const getEditableResult = async (id: number) => (await query<EditableResult>(`${EDITABLE} where x.id = $1::int`, [id]))[0] ?? null;

export const getAllClubs = () => query<{ id: number; name: string }>("select id, name from clubs order by name");
/** Podpowiedzi nazwisk: zawodnicy tej płci w wieku zbliżonym do kategorii. */
export const getAthleteNames = (girl: boolean, from: number, to: number) =>
  query<{ name: string; birth_year: number }>(
    "select name, birth_year from athletes where girl = $1::boolean and birth_year between $2::int and $3::int order by name",
    [girl, from - 1, to + 1],
  );

export interface PodiumRow {
  group_no: number;
  place: number;
  athlete: string;
  slug: string;
  club: string | null;
  total: number | null;
}
export const getPodiums = (eventId: number) =>
  query<PodiumRow>(
    `select r.group_no, x.place, a.name as athlete, a.slug, c.name as club, x.total
     from results x join races r on r.id = x.race_id join athletes a on a.id = x.athlete_id left join clubs c on c.id = x.club_id
     where r.event_id = $1::int and x.place <= 3 order by r.group_no, x.place, a.name`,
    [eventId],
  );

const GROUP_LIST = "in (select value::int from json_array_elements_text($3::text::json))";
const IN_CATEGORY = "($2 = 'gen' or ($2 = 'sl' and r.discipline in ('SL', 'SL-KL')) or ($2 = 'gs' and r.discipline = 'GS'))";

export interface StandingRow {
  group_no: number;
  athlete_id: number;
  place: number;
  athlete: string;
  slug: string;
  birth_year: number;
  club: string | null;
  club_slug: string | null;
  total: number;
  counted: number[];
}
export const getStandings = (season: number, category: Category, groups: number[]) =>
  query<StandingRow>(
    `select s.group_no, s.athlete_id, s.place, a.name as athlete, a.slug, a.birth_year, c.name as club, c.slug as club_slug, s.total, s.counted
     from standings s join athletes a on a.id = s.athlete_id left join clubs c on c.id = s.club_id
     where s.season = $1::int and s.category = $2 and s.group_no ${GROUP_LIST}
     order by s.total desc, a.name`,
    [season, category, JSON.stringify(groups)],
  );

/** Punkty zawodników grupy w kolejnych edycjach. */
export const getGroupPoints = (season: number, category: Category, groups: number[]) =>
  query<{ athlete_id: number; no: number; points: number }>(
    `select x.athlete_id, e.no, x.points
     from results x join races r on r.id = x.race_id join events e on e.id = r.event_id
     where e.season = $1::int and e.kind = 'liga' and r.group_no ${GROUP_LIST} and x.status <> 'DNS'
       and ${IN_CATEGORY}`,
    [season, category, JSON.stringify(groups)],
  );

export const getGroupEvents = (season: number, category: Category, groups: number[]) =>
  query<{ no: number; id: number; place: string }>(
    `select distinct e.no, e.id, e.place from races r join events e on e.id = r.event_id
     where e.season = $1::int and e.kind = 'liga' and r.group_no ${GROUP_LIST} and ${IN_CATEGORY}
     order by e.no`,
    [season, category, JSON.stringify(groups)],
  );

export interface ClubStanding {
  place: number;
  id: number;
  name: string;
  slug: string;
  total: number;
  scorers: number;
}
export const getClubStandings = (season: number, category: Category, groups: number[]) =>
  query<ClubStanding>(
    `select rank() over (order by sum(s.total) desc)::int as place, c.id, c.name, c.slug,
       sum(s.total)::int as total, count(*)::int as scorers
     from standings s join clubs c on c.id = s.club_id
     where s.season = $1::int and s.category = $2
       and s.group_no in (select value::int from json_array_elements_text($3::text::json))
     group by c.id order by place, c.name`,
    [season, category, JSON.stringify(groups)],
  );

/** Czołówka generalki w każdej grupie. */
export const getLeaders = (season: number) =>
  query<{ group_no: number; place: number; athlete: string; slug: string; club: string | null; total: number }>(
    `select s.group_no, s.place, a.name as athlete, a.slug, c.name as club, s.total
     from standings s join athletes a on a.id = s.athlete_id left join clubs c on c.id = s.club_id
     where s.season = $1::int and s.category = 'gen' and s.place <= 5 order by s.group_no, s.place, a.name`,
    [season],
  );

export interface Athlete {
  id: number;
  slug: string;
  name: string;
  birth_year: number;
  girl: boolean;
}
export const getAthlete = cache(
  async (slug: string) =>
    (await query<Athlete>("select id, slug, name, birth_year, girl from athletes where slug = $1", [slug]))[0] ?? null,
);

export interface AthleteStart {
  event_id: number;
  season: number;
  kind: EventKind;
  no: number;
  date: string;
  venue: string;
  group_no: number;
  discipline: Discipline;
  club: string | null;
  club_slug: string | null;
  status: Status;
  place: number | null;
  run1: number | null;
  run2: number | null;
  total: number | null;
  points: number;
  note: string | null;
  /** czas zwycięzcy i liczba startujących w tej grupie */
  best: number | null;
  starters: number;
}
export const getAthleteStarts = (id: number) =>
  query<AthleteStart>(
    `select e.id as event_id, e.season, e.kind, e.no, to_char(e.date, 'YYYY-MM-DD') as date, e.place as venue,
       r.group_no, r.discipline, c.name as club, c.slug as club_slug, x.status, x.place, x.run1, x.run2, x.total, x.points, x.note,
       (select min(y.total) from results y where y.race_id = r.id) as best,
       (select count(*)::int from results y where y.race_id = r.id and y.status <> 'DNS') as starters
     from results x join races r on r.id = x.race_id join events e on e.id = r.event_id left join clubs c on c.id = x.club_id
     where x.athlete_id = $1::int order by e.date desc`,
    [id],
  );

export const getAthleteStandings = (id: number) =>
  query<{ season: number; category: Category; group_no: number; place: number; total: number; counted: number[]; size: number; year_place: number; year_size: number }>(
    `select s.season, s.category, s.group_no, s.place, s.total, s.counted,
       (select count(*)::int from standings o where o.season = s.season and o.category = s.category and o.group_no = s.group_no) as size,
       y.year_place, y.year_size
     from standings s cross join lateral (
       select (count(*) filter (where o.total > s.total) + 1)::int as year_place, count(*)::int as year_size
       from standings o join athletes b on b.id = o.athlete_id
       where o.season = s.season and o.category = s.category and o.group_no = s.group_no
         and b.birth_year = (select birth_year from athletes where id = s.athlete_id)
     ) y where s.athlete_id = $1::int order by s.season desc, s.category`,
    [id],
  );

export const getClub = cache(
  async (slug: string) =>
    (await query<{ id: number; slug: string; name: string }>("select id, slug, name from clubs where slug = $1", [slug]))[0] ?? null,
);

export const getClubHistory = (id: number) =>
  query<{ season: number; place: number; total: number; scorers: number }>(
    `select season, place, total, scorers from (
       select season, club_id, rank() over (partition by season order by sum(total) desc)::int as place,
         sum(total)::int as total, count(*)::int as scorers
       from standings where category = 'gen' and club_id is not null group by season, club_id
     ) t where club_id = $1::int order by season desc`,
    [id],
  );

export const getClubMembers = (id: number, season: number) =>
  query<{ athlete: string; slug: string; birth_year: number; group_no: number; place: number; total: number }>(
    `select a.name as athlete, a.slug, a.birth_year, s.group_no, s.place, s.total
     from standings s join athletes a on a.id = s.athlete_id
     where s.club_id = $1::int and s.season = $2::int and s.category = 'gen' order by s.total desc, a.name`,
    [id, season],
  );

export const getClubMedals = async (id: number, season: number) =>
  (
    await query<{ first: number; second: number; third: number; starters: number }>(
      `select count(*) filter (where x.place = 1)::int as first, count(*) filter (where x.place = 2)::int as second,
         count(*) filter (where x.place = 3)::int as third, count(distinct x.athlete_id)::int as starters
       from results x join races r on r.id = x.race_id join events e on e.id = r.event_id
       where x.club_id = $1::int and e.season = $2::int and e.kind = 'liga' and x.status <> 'DNS'`,
      [id, season],
    )
  )[0];

export async function search(text: string) {
  const words = searchText(text).split(" ").filter(Boolean).slice(0, 5);
  if (!words.length || words.join("").length < 2) return { athletes: [], clubs: [] };
  const where = (col: string) => words.map((_, i) => `${col} like '%' || $${i + 1} || '%'`).join(" and ");
  const [athletes, clubs] = await Promise.all([
    query<{ name: string; slug: string; birth_year: number; club: string | null; last_season: number }>(
      `select a.name, a.slug, a.birth_year, l.club, l.season as last_season
       from athletes a join lateral (
         select c.name as club, e.season from results x join races r on r.id = x.race_id join events e on e.id = r.event_id
         left join clubs c on c.id = x.club_id where x.athlete_id = a.id order by e.date desc limit 1
       ) l on true
       where ${where("a.search")} order by (' ' || a.search) like '% ' || $1 || '%' desc, l.season desc, a.name limit 40`,
      words,
    ),
    query<{ name: string; slug: string }>(`select name, slug from clubs where ${where("search")} order by (' ' || search) like '% ' || $1 || '%' desc, name limit 12`, words),
  ]);
  return { athletes, clubs };
}
