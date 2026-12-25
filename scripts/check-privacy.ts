// Czy w plikach przygotowanych do commita nie ma nazwisk zawodników ani kluczy: npx tsx scripts/check-privacy.ts
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { connectLocal } from "../src/lib/db";
import { personKey } from "../src/lib/league/names";

async function main() {
  const db = await connectLocal("data/pglite");
  const names = (await db.query<{ key: string }>("select distinct key from athlete_aliases")).map((r) => r.key.split(" "));
  const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" }).split("\n").filter((f) => f && existsSync(f) && f !== "package-lock.json" && f !== "scripts/check-privacy.ts");
  let bad = 0;
  for (const f of files) {
    if (/^(data|\.claude)\/|\.pdf$|(^|\/)\.env(?!\.example)/.test(f)) {
      console.log("nie powinno trafić do repo:", f);
      bad++;
    }
    readFileSync(f, "utf8").split("\n").forEach((line, i) => {
      const words = new Set(personKey(line.replace(/[^\p{L}\s-]/gu, " ")).split(" "));
      const hit = names.find((n) => n.length > 1 && n.every((w) => words.has(w)));
      const secret = /postgres(ql)?:\/\/\S+:\S+@|sb_secret_|eyJ[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}/.test(line);
      if (hit || secret) {
        console.log(`${f}:${i + 1}`, secret ? "wygląda na klucz" : "nazwisko zawodnika");
        bad++;
      }
    });
  }
  console.log(`sprawdzono plików: ${files.length}, problemów: ${bad}`);
  process.exit(bad ? 1 : 0);
}
main();
