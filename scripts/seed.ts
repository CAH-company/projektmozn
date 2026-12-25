/**
 * Import historii 2021–2027 z data/pdf i data/ofla.
 *   npx tsx scripts/seed.ts            → lokalna baza w data/pglite (tworzona od zera)
 *   npx tsx scripts/seed.ts --remote   → baza z DATABASE_URL (tylko pusta; migracje muszą być już wgrane)
 */
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { connectLocal, connectPostgres, type Db } from "../src/lib/db";
import { givenNames, orderName, personKey, searchText, slugify } from "../src/lib/league/names";
import { recomputeSeason } from "../src/lib/server/recompute";
import { CLUB_ALIASES, loadHistory, top } from "./history";

const LOCAL = "data/pglite";
const ROMAN: Record<number, string> = {
  2021: "XXXIII", 2022: "XXXIV", 2023: "XXXV", 2024: "XXXVI", 2025: "XXXVII", 2026: "XXXVIII", 2027: "XXXIX",
};
const NICE_CLUBS: Record<string, string> = {
  frajdazakopane: "Frajda Zakopane", ryskalski: "Ryskalski", sportszok: "SportSzok", sporteum: "Sporteum", yeti: "Yeti",
  czorsztynski: "Czorsztyn-Ski", lksczorsztynski: "LKS Czorsztyn-Ski", racestrefa: "Race Strefa", niezrzeszeni: "Niezrzeszeni",
  mksbabiagora: "MKS Babia Góra", ksazszakopane: "KS AZS Zakopane", snptt1907zakopane: "SN-PTT 1907 Zakopane",
  knmagurapp: "KN Magura", fundacjapotworyklub: "Potwory Klub Sportowy", ksbialyslad: "KS Biały Ślad", ksbeskidy: "KS Beskidy",
};

function unique(base: string, used: Set<string>) {
  let slug = base;
  for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
  used.add(slug);
  return slug;
}

async function insert(db: Db, table: string, rows: Record<string, unknown>[]) {
  const cols = Object.keys(rows[0]).join(", ");
  for (let i = 0; i < rows.length; i += 4000) {
    await db.query(
      `insert into ${table} (${cols}) overriding system value select ${cols} from jsonb_populate_recordset(null::${table}, $1::text::jsonb)`,
      [JSON.stringify(rows.slice(i, i + 4000))],
    );
  }
  console.log(table, rows.length);
}

async function main() {
  const remote = process.argv.includes("--remote");
  let db: Db;
  let end = async () => {};
  if (remote) {
    if (!process.env.DATABASE_URL) throw new Error("Brak DATABASE_URL.");
    const pg = connectPostgres(process.env.DATABASE_URL);
    db = pg;
    end = () => pg.end();
    const [{ n }] = await db.query<{ n: number }>("select count(*)::int n from results");
    if (n) throw new Error(`Baza ma już ${n} wyników, nie nadpisuję.`);
  } else {
    if (existsSync(LOCAL)) rmSync(LOCAL, { recursive: true });
    const local = await connectLocal(LOCAL);
    for (const f of readdirSync("supabase/migrations").sort()) await local.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
    db = local;
  }

  const h = await loadHistory();
  const clubId = new Map([...h.clubNames.keys()].map((k, i) => [k, i + 1]));
  const athleteId = new Map(h.athletes.map((a, i) => [a, i + 1]));

  await db.tx(async (t) => {
    const seasons = [...new Set(h.races.map((r) => r.season))].sort();
    await insert(t, "seasons", seasons.map((year) => ({ year, name: `${ROMAN[year]} Liga MOZN`, finished: year < 2027 })));

    const clubSlugs = new Set<string>();
    await insert(t, "clubs", [...h.clubNames].map(([key, names]) => {
      const name = NICE_CLUBS[key] ?? top(names);
      return { id: clubId.get(key), slug: unique(slugify(name), clubSlugs), name, search: searchText([name, ...names.keys()].join(" ")) };
    }));
    const aliases = new Map([...clubId].map(([k, id]) => [k, id]));
    for (const [from, to] of Object.entries(CLUB_ALIASES)) if (clubId.has(to)) aliases.set(from, clubId.get(to)!);
    await insert(t, "club_aliases", [...aliases].map(([key, club_id]) => ({ key, club_id })));

    const slugs = new Set<string>();
    const given = givenNames(h.athletes.map((a) => top(a.names)));
    const people = new Map<string, Record<string, unknown>>();
    await insert(t, "athletes", h.athletes.map((a) => {
      const id = athleteId.get(a)!;
      const name = top(a.names);
      for (const birth_year of a.years.keys()) for (const key of a.keys) {
        const k = `${key}|${birth_year}|${a.girl}`;
        if (!people.has(k)) people.set(k, { key, birth_year, girl: a.girl, athlete_id: id });
      }
      return { id, slug: unique(slugify(name), slugs), name: orderName(name, given), birth_year: top(a.years), girl: a.girl, search: searchText([...a.names.keys()].join(" ") + " " + personKey(name)) };
    }));
    await insert(t, "athlete_aliases", [...people.values()]);

    const events = new Map<string, Record<string, unknown>>();
    for (const r of h.races) {
      const k = `${r.kind}-${r.season}-${r.no}`;
      if (!events.has(k)) events.set(k, { id: events.size + 1, season: r.season, kind: r.kind, no: r.no, date: r.date, place: r.place });
    }
    await insert(t, "events", [...events.values()]);
    await insert(t, "races", h.races.map((r, i) => ({
      id: i + 1, event_id: events.get(`${r.kind}-${r.season}-${r.no}`)!.id, group_no: r.group, discipline: r.discipline,
      gates: r.gates, setter: r.setter, courses: r.courses, source_url: r.source, from_ranking: r.fromRanking,
    })));

    let id = 0;
    const seen = new Set<string>();
    await insert(t, "results", h.races.flatMap((r, i) => r.results.flatMap((x) => {
      const k = `${i}|${athleteId.get(x.athlete)}`;
      if (seen.has(k)) {
        console.log("powtórzony wynik:", r.season, r.no, r.group, x.name, x.birthYear, x.status);
        return [];
      }
      seen.add(k);
      return [{
        id: ++id, race_id: i + 1, athlete_id: athleteId.get(x.athlete), club_id: x.clubKey ? clubId.get(x.clubKey) : null,
        bib: x.bib, status: x.status, place: x.place, run1: x.run1, run2: x.run2, total: x.total, points: x.points, note: x.note,
      }];
    })));
    for (const table of ["clubs", "athletes", "events", "races", "results"]) {
      await t.query(`select setval(pg_get_serial_sequence('${table}', 'id'), (select max(id) from ${table}))`);
    }
    for (const s of seasons) console.log("klasyfikacje", s, await recomputeSeason(t, s));
  });
  await end();
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
