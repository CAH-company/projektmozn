/**
 * Porządki w istniejącej bazie: jednolity zapis „Nazwisko Imię” i ponowne przeliczenie klasyfikacji.
 *   npx tsx scripts/maintain.ts [--remote] [--write]     (bez --write tylko pokazuje liczby)
 */
import { connectLocal, connectPostgres, type Db } from "../src/lib/db";
import { givenNames, orderName } from "../src/lib/league/names";
import { recomputeSeason } from "../src/lib/server/recompute";

async function main() {
  const db: Db = process.argv.includes("--remote") ? connectPostgres(process.env.DATABASE_URL!) : await connectLocal("data/pglite");
  const rows = await db.query<{ id: number; name: string }>("select id, name from athletes order by id");
  const given = givenNames(rows.map((r) => r.name));
  const changed = rows.map((r) => ({ id: r.id, old: r.name, name: orderName(r.name, given) })).filter((r) => r.name !== r.old);
  console.log("imion:", given.size, "zawodników:", rows.length, "do zmiany zapisu:", changed.length);
  const last = (n: string) => n.split(" ").at(-1)!.toLowerCase();
  const unsure = rows.filter((r) => !given.has(last(orderName(r.name, given))));
  console.log("ostatni wyraz nie jest znanym imieniem:", unsure.length);
  if (process.argv.includes("--write")) {
    await db.tx(async (t) => {
      await t.query(
        "update athletes a set name = c.name from jsonb_to_recordset($1::text::jsonb) as c(id int, name text) where a.id = c.id",
        [JSON.stringify(changed)],
      );
      for (const s of await t.query<{ year: number }>("select year from seasons order by year")) {
        console.log("klasyfikacje", s.year, await recomputeSeason(t, s.year));
      }
    });
  }
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
