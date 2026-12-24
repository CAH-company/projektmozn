import type { Db } from "../db";
import { bestOf, isSlalom, SL_BEST_OF } from "../league/rules";
import { rank, tally, type Start } from "../league/standings";
import type { Discipline } from "../league/types";

interface Row {
  group_no: number;
  no: number;
  discipline: Discipline;
  athlete_id: number;
  club_id: number | null;
  points: number;
}

/** Przelicza generalkę oraz klasyfikacje slalomu i giganta całego sezonu. Klubowa jest sumą tych wierszy. */
export async function recomputeSeason(db: Db, season: number) {
  const [info] = await db.query<{ finished: boolean }>("select finished from seasons where year = $1", [season]);
  const rows = await db.query<Row>(
    `select r.group_no, e.no, r.discipline, x.athlete_id, x.club_id, x.points
     from results x join races r on r.id = x.race_id join events e on e.id = r.event_id
     where e.season = $1 and e.kind = 'liga'
     order by e.no`,
    [season],
  );

  const out: object[] = [];
  for (const category of ["gen", "sl", "gs"] as const) {
    const byGroup = new Map<number, Row[]>();
    for (const r of rows) {
      if (category === "sl" && !isSlalom(r.discipline)) continue;
      if (category === "gs" && r.discipline !== "GS") continue;
      byGroup.set(r.group_no, [...(byGroup.get(r.group_no) ?? []), r]);
    }
    for (const [group, list] of byGroup) {
      const held = new Set(list.map((r) => r.no)).size;
      // Regulamin nie zna klasyfikacji giganta, więc sumujemy w niej wszystkie starty.
      const best = category === "gs" ? held : category === "sl" ? SL_BEST_OF : bestOf(season, group, held, info.finished);
      const starts = new Map<number, Start[]>();
      for (const r of list) {
        const s = starts.get(r.athlete_id) ?? [];
        s.push({ event: r.no, points: r.points, club: r.club_id });
        starts.set(r.athlete_id, s);
      }
      const tallies = [...starts]
        .map(([athlete, s]) => ({ athlete, club: s.findLast((x) => x.club != null)?.club ?? null, ...tally(s, best) }))
        .filter((t) => t.total > 0);
      for (const t of rank(tallies, (x) => x.total)) {
        out.push({
          season, category, group_no: group, athlete_id: t.athlete, club_id: t.club, place: t.place,
          total: t.total, gross: t.gross, counted: t.counted.map((c) => c.event).sort((a, b) => a - b),
        });
      }
    }
  }

  await db.query("delete from standings where season = $1", [season]);
  await db.query(
    `insert into standings (season, category, group_no, athlete_id, club_id, place, total, gross, counted)
     select season, category, group_no, athlete_id, club_id, place, total, gross, counted
     from jsonb_populate_recordset(null::standings, $1::text::jsonb)`,
    [JSON.stringify(out)],
  );
  return out.length;
}
