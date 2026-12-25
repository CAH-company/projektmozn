/**
 * Uzupełnia trasy (godzina startu, bramki, ustawiacz każdego przejazdu) i drabinki PSL z plików w data/pdf i data/ofla.
 * Zmienia tylko kolumny courses, bracket i source_url w tabeli races.
 *   npx tsx scripts/courses.ts [--remote] [--write]     (bez --write tylko pokazuje liczby)
 */
import { readFileSync } from "node:fs";
import { connectLocal, connectPostgres, type Db } from "../src/lib/db";
import { inflateRawSync } from "node:zlib";
import { parseBracket } from "../src/lib/league/bracket";
import { editDistance, personKey } from "../src/lib/league/names";
import { readPages, type Cell } from "../src/lib/league/pdf";
import { groupYears, isGirls } from "../src/lib/league/rules";
import { loadHistory } from "./history";

const PSL = [
  { season: 2021, no: 8, file: "psl2021.pdf", url: "2021/wyniki/psl2021.pdf" },
  { season: 2023, no: 9, file: "w9ed512.xlsx", url: "2023/w9ed512.xlsx" },
  { season: 2025, no: 9, file: "w9edpsl.pdf", url: "2025/w9edpsl.pdf" },
  { season: 2026, no: 10, file: "w10edall.pdf", url: "2026/w10edall.pdf" },
];

/** Arkusz z 2023 ma układ wydruku: jeden wiersz to 12,5 punktu, kolumny A–L jak kolumny rund. Każda grupa to osobna strona. */
function readSheet(zip: Buffer): Cell[][] {
  const open = (name: string) => {
    for (let at = zip.indexOf("PK\x01\x02"); at >= 0; at = zip.indexOf("PK\x01\x02", at + 4)) {
      const length = zip.readUInt16LE(at + 28);
      if (zip.toString("utf8", at + 46, at + 46 + length) !== name) continue;
      const local = zip.readUInt32LE(at + 42);
      const from = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(from, from + zip.readUInt32LE(at + 20));
      return (zip.readUInt16LE(at + 10) ? inflateRawSync(data) : data).toString("utf8");
    }
    throw new Error(`brak ${name}`);
  };
  const shared = [...open("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => [...m[1].matchAll(/<t[^>]*>([^<]*)/g)].map((t) => t[1]).join(""));
  const X = [20, 44, 163, 223, 247, 367, 426, 450, 570, 630, 654, 773];
  const pages: Cell[][] = [];
  for (const m of open("xl/worksheets/sheet1.xml").matchAll(/<c r="([A-L])(\d+)"([^>]*)><v>([^<]*)/g)) {
    const s = (m[3].includes('t="s"') ? shared[+m[4]] : m[4]).trim();
    if (/LIGA MOZN/.test(s)) pages.push([]);
    pages.at(-1)?.push({ x: X["ABCDEFGHIJKL".indexOf(m[1])], y: -12.5 * +m[2], s });
  }
  // Nagłówek rund stoi w arkuszu o wiersz nad pierwszą parą, a na wydruku 22 punkty.
  return pages.map((p) => p.map((c) => (/fina[łl]$/i.test(c.s) ? { ...c, y: c.y + 9.5 } : c)));
}

async function brackets(db: Db, write: boolean) {
  const aliases = await db.query<{ key: string; birth_year: number; girl: boolean; athlete_id: number }>("select key, birth_year, girl, athlete_id from athlete_aliases");
  for (const f of PSL) {
    const data = readFileSync(`data/pdf/${f.season}/${f.file}`);
    const pages = f.file.endsWith("xlsx") ? readSheet(data) : await readPages(new Uint8Array(data));
    const races = await db.query<{ id: number; group_no: number }>(
      "select r.id, r.group_no from races r join events e on e.id = r.event_id where e.season = $1::int and e.kind = 'liga' and e.no = $2::int and r.discipline = 'PSL'",
      [f.season, f.no],
    );
    let found = 0;
    let unknown = 0;
    let differ = 0;
    for (const race of races) {
      const page = pages.find((p) => p.some((c) => new RegExp(`^(Grupa |Wyniki )?K0?${race.group_no}$`).test(c.s)) && p.some((c) => /^1\/8 fina/i.test(c.s)));
      const bracket = page && parseBracket(page);
      if (bracket) {
        found++;
        const scored = await db.query<{ id: number; name: string; place: number }>(
          "select a.id, a.name, x.place from results x join athletes a on a.id = x.athlete_id where x.race_id = $1::int",
          [race.id],
        );
        const girl = isGirls(race.group_no);
        const [from, to] = groupYears(f.season, race.group_no);
        const pool = [
          ...scored.map((s) => ({ key: personKey(s.name), id: s.id, scored: true })),
          ...aliases.filter((a) => a.girl === girl && a.birth_year >= from && a.birth_year <= to).map((a) => ({ key: a.key, id: a.athlete_id, scored: scored.some((s) => s.id === a.athlete_id) })),
        ];
        const only = (list: typeof pool) => (new Set(list.map((p) => p.id)).size === 1 ? list[0].id : null);
        const idOf = (name: string) => {
          const key = personKey(name);
          return only(pool.filter((p) => p.scored && p.key === key)) ?? only(pool.filter((p) => p.key === key)) ?? only(pool.filter((p) => p.scored && editDistance(p.key, key) <= 3));
        };
        const reached = new Map<number, number>();
        const linked = bracket.map((round, r) =>
          round.map((s, i) => {
            const id = s && idOf(s.name!);
            if (id) reached.set(id, r < 3 ? [9, 5, 3][r] : (i < 2 ? 1 : 3) + (s!.win ? 0 : 1));
            if (s && !id && r === 0) unknown++;
            return s && id ? { ...s, id, name: null } : s;
          }),
        );
        for (const s of scored) if (reached.get(s.id) !== s.place) { differ++; console.log(`  ${f.season} K${race.group_no}: w rankingu miejsce ${s.place}, w drabince ${reached.get(s.id) ?? "brak"} (id ${s.id})`); }
        if (write) await db.query("update races set bracket = $2::text::jsonb where id = $1::int", [race.id, JSON.stringify(linked)]);
      }
      if (write) await db.query("update races set source_url = $2 where id = $1::int and from_ranking", [race.id, `https://www.mozn.pl/${f.url}`]);
    }
    console.log(`PSL ${f.season}: grup ${races.length}, drabinek ${found}, bez profilu ${unknown}, różnic z rankingiem ${differ}`);
  }
}

async function main() {
  const remote = process.argv.includes("--remote");
  const write = process.argv.includes("--write");
  const h = await loadHistory();
  const rows = h.races
    .filter((r) => r.courses.length)
    .map((r) => ({ season: r.season, kind: r.kind, no: r.no, group_no: r.group, courses: r.courses }));
  let db: Db;
  if (remote) db = connectPostgres(process.env.DATABASE_URL!);
  else {
    const local = await connectLocal("data/pglite");
    if (write) await local.exec(readFileSync("supabase/migrations/20261225000000_courses.sql", "utf8"));
    db = local;
  }
  const match = `from jsonb_to_recordset($1::text::jsonb) as c(season int, kind text, no int, group_no int, courses jsonb)
     join events e on e.season = c.season and e.kind = c.kind and e.no = c.no`;
  const [{ n }] = await db.query<{ n: number }>(`select count(*)::int as n ${match} join races r on r.event_id = e.id and r.group_no = c.group_no`, [JSON.stringify(rows)]);
  console.log("wyścigi z trasą w PDF:", rows.length, "znalezione w bazie:", n, "z dwoma przejazdami:", rows.filter((r) => r.courses.length > 1).length);
  if (write) {
    const done = await db.query(`update races r set courses = c.courses ${match} where r.event_id = e.id and r.group_no = c.group_no returning r.id`, [JSON.stringify(rows)]);
    console.log("zapisane:", done.length);
  }
  await brackets(db, write);
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
