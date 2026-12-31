/**
 * Próba generalna panelu: na kopii lokalnej bazy usuwa ostatnią edycję, wgrywa jej PDF-y tą samą drogą
 * co panel i porównuje rankingi z importem historii.  npx tsx scripts/check-import.ts
 */
import { cpSync, readFileSync, rmSync } from "node:fs";
import { connectLocal } from "../src/lib/db";
import { preview, publish } from "../src/lib/server/import";
import { recomputeSeason } from "../src/lib/server/recompute";

const COPY = "data/pglite-test";

async function main() {
  rmSync(COPY, { recursive: true, force: true });
  cpSync("data/pglite", COPY, { recursive: true });
  const db = await connectLocal(COPY);
  const snapshot = () =>
    db.query(`select s.category, s.group_no, a.name, a.birth_year, c.name as club, s.place, s.total, s.counted
      from standings s join athletes a on a.id = s.athlete_id left join clubs c on c.id = s.club_id
      where s.season = 2027 order by 1, 2, 6, 3, 4`);
  const before = await snapshot();

  await db.query("delete from events where season = 2027 and no = 2");
  // Zawodnicy znani tylko z tej edycji mają być dla panelu nowi.
  await db.query("delete from standings where season = 2027");
  await db.query("delete from athletes a where not exists (select 1 from results x where x.athlete_id = a.id)");
  await recomputeSeason(db, 2027);
  const uploadIds: number[] = [];
  for (const f of ["w2ed14", "w2ed56", "w2ed712"]) {
    const [u] = await db.query<{ id: number }>("insert into uploads (filename, data, created_by) values ($1, $2, 'test') returning id", [
      `${f}.pdf`, new Uint8Array(readFileSync(`data/pdf/2027/${f}.pdf`)),
    ]);
    uploadIds.push(u.id);
  }
  const p = await preview(db, uploadIds);
  console.log("podgląd:", p.date, p.place, "grup:", p.groups.length, "nowych:", p.athletes.length, "z podpowiedzią:",
    p.athletes.filter((a) => a.candidates.length).length, "do decyzji:", p.athletes.filter((a) => !a.suggested).length,
    "kluby:", p.clubs.length, "ostrzeżenia:", p.warnings);
  const input = {
    uploadIds, season: 2027, kind: "liga" as const, no: 2, date: p.date!, place: "Grapa-Ski",
    disciplines: Object.fromEntries([7, 8, 9, 10, 11, 12].map((g) => [g, "SL" as const])), replace: false, choices: {},
  };
  const t = Date.now();
  await publish(db, input);
  console.log("publikacja:", Date.now() - t, "ms");
  const after = await snapshot();
  const a = new Set(before.map((x) => JSON.stringify(x)));
  const b = new Set(after.map((x) => JSON.stringify(x)));
  console.log("wiersze rankingu:", before.length, after.length, "różnice:", [...a].filter((x) => !b.has(x)), [...b].filter((x) => !a.has(x)));
  console.log("drugi raz bez zgody:", await publish(db, input).then(() => "BŁĄD: przeszło", (e) => e.message));
  await publish(db, { ...input, replace: true });
  console.log("po zastąpieniu bez zmian:", JSON.stringify(await snapshot()) === JSON.stringify(after));
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
