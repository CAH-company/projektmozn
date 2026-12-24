// Kontrola plików OFLA: npx tsx scripts/check-ofla.ts
import { readdirSync, readFileSync } from "node:fs";
import { parseResultsPdf } from "../src/lib/league/parse-results";

async function main() {
  for (const f of readdirSync("data/ofla")) {
    const p = await parseResultsPdf(new Uint8Array(readFileSync(`data/ofla/${f}`)));
    const groups = p.groups.map((g) => `K${g.group}:${g.results.length} ${g.label ?? ""}`).join(" | ");
    console.log(f, p.date, p.place, p.gates, groups, p.warnings.length, p.warnings.slice(0, 3));
  }
}
main();
