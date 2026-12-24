// Kontrola parsera na wszystkich pobranych plikach: npx tsx scripts/check-parse.ts
import { readdirSync, readFileSync } from "node:fs";
import { parseClubRanking, parseIndividualRanking } from "../src/lib/league/parse-ranking";
import { parseResultsPdf } from "../src/lib/league/parse-results";

async function main() {
  let results = 0;
  let warnings = 0;
  for (const y of readdirSync("data/pdf")) {
    for (const f of readdirSync(`data/pdf/${y}`)) {
      const data = new Uint8Array(readFileSync(`data/pdf/${y}/${f}`));
      if (/^(w|psl).*pdf$/.test(f)) {
        const p = await parseResultsPdf(data);
        const n = p.groups.reduce((s, g) => s + g.results.length, 0);
        results += n;
        warnings += p.warnings.length;
        if (p.warnings.length || !p.date) console.log(`${y}/${f} (${n}) ${p.date}`, p.warnings.slice(0, 4).join(" ; "), p.warnings.length);
      } else if (/^ri/.test(f)) {
        const r = await parseIndividualRanking(data);
        const bad = r.rows.filter(
          (x) => [x.total, ...x.points].some(Number.isNaN) || !x.name || !x.club || x.points.reduce((a, b) => a + b, 0) < x.total,
        );
        const cols = [...new Set(r.rows.map((x) => x.points.length))];
        console.log(`RANKING ${y}/${f}: ${r.rows.length}, limity ${JSON.stringify(r.bestOf)}, kolumn ${cols}, podejrzane ${bad.length}, pominięte ${r.skipped.length}`);
        if (bad[0] || r.skipped[0]) console.log("   ", JSON.stringify(bad[0]), r.skipped[0]);
      } else if (/^rk/.test(f)) {
        const r = await parseClubRanking(data);
        console.log(`KLUBY ${y}/${f}: ${r.length}, niezgodna suma: ${r.filter((x) => x.groups.reduce((a, b) => a + b, 0) !== x.total).length}`);
      }
    }
  }
  console.log("wyników", results, "ostrzeżeń", warnings);
}
main();
