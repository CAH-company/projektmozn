// Podgląd surowego układu tekstu w PDF: npx tsx scripts/dump-pdf.ts <plik> [maks. liczba wierszy]
import { readFileSync } from "node:fs";
import { getDocumentProxy } from "unpdf";

async function main() {
  const [file, limit = "60"] = process.argv.slice(2);
  const doc = await getDocumentProxy(new Uint8Array(readFileSync(file)));
  let printed = 0;
  for (let p = 1; p <= doc.numPages && printed < +limit; p++) {
    const { items } = await (await doc.getPage(p)).getTextContent();
    const rows = new Map<number, { x: number; s: string }[]>();
    for (const i of items) {
      if (!("str" in i) || !i.str.trim()) continue;
      const y = Math.round(i.transform[5]);
      rows.set(y, [...(rows.get(y) ?? []), { x: Math.round(i.transform[4]), s: i.str }]);
    }
    console.log(`--- strona ${p}/${doc.numPages}`);
    for (const [y, r] of [...rows].sort((a, b) => b[0] - a[0])) {
      if (printed++ >= +limit) break;
      console.log(y, r.sort((a, b) => a.x - b.x).map((c) => `${c.x}:${c.s}`).join(" | "));
    }
  }
}
main();