// Porównanie klasyfikacji liczonych przez aplikację z oficjalnymi: npx tsx scripts/check-history.ts
import { writeFileSync } from "node:fs";
import { clubKey, personKey } from "../src/lib/league/names";
import { parseClubRanking, parseIndividualRanking } from "../src/lib/league/parse-ranking";
import { bestOf, isSlalom, SL_BEST_OF } from "../src/lib/league/rules";
import { tally, type Start } from "../src/lib/league/standings";
import { EVENTS } from "./events";
import { CLUB_ALIASES, loadHistory, RANKING_FILES, read, top, type Athlete } from "./history";

async function main() {
  const h = await loadHistory();
  console.log(`wyścigów ${h.races.length}, zawodników ${h.athletes.length}, klubów ${h.clubNames.size}, połączeń ${h.merges.length}`);
  console.log("ostrzeżenia:", h.warnings, "niedopasowani:", h.unmatched);
  const report: string[] = [];
  const clubIds = [...h.clubNames.keys()];

  for (const season of h.official.keys()) {
    for (const slalom of [false, true]) {
      const files = RANKING_FILES[season];
      const official = slalom ? (await parseIndividualRanking(read(season, files.slalom))).rows : h.official.get(season)!;
      const clubTotals = new Map<string, number>();
      const lastTotals = new Map<string, number>();
      const totals = new Map<string, number>();
      for (let group = 1; group <= 12; group++) {
        const races = h.races.filter((r) => r.kind === "liga" && r.season === season && r.group === group && (!slalom || isSlalom(r.discipline)));
        const starts = new Map<Athlete, Start[]>();
        for (const r of races) {
          for (const x of r.results) {
            const s = { event: r.no, points: x.points, club: x.clubKey ? clubIds.indexOf(x.clubKey) : null };
            starts.set(x.athlete, [...(starts.get(x.athlete) ?? []), s]);
          }
        }
        const held = EVENTS.filter((e) => e.season === season && e.disciplines[group >= 7 ? 0 : group >= 5 ? 1 : 2]).length;
        for (const [a, s] of starts) {
          const t = tally(s, slalom ? SL_BEST_OF : bestOf(season, group, held, true));
          for (const k of a.keys) totals.set(`${group}|${k}`, t.total);
          const last = [...s].sort((x, y) => y.event - x.event).find((x) => x.club != null)?.club;
          if (last != null) lastTotals.set(clubIds[last], (lastTotals.get(clubIds[last]) ?? 0) + t.total);
          for (const c of t.counted) if (c.club != null) clubTotals.set(clubIds[c.club], (clubTotals.get(clubIds[c.club]) ?? 0) + c.points);
        }
      }
      const bad = official.filter((o) => totals.get(`${o.group}|${personKey(o.name)}`) !== o.total);
      const name = `${season} ${slalom ? "SL" : "generalka"}`;
      report.push(`## ${name}`, ...bad.map((o) => `   K${o.group} ${o.name}: oficjalnie ${o.total}, u nas ${totals.get(`${o.group}|${personKey(o.name)}`)} [${o.points}]`));
      const EXTRA: Record<string, string> = { kssnptt1907zakopane: "snptt1907zakopane", uknzerebskiacademy: "zerebskiacademy", kswielkopolskaszkolana: "kswielkopolskasn", sibiurallyteamromania: "sibiurallyteam" };
      const merged = new Map<string, number>();
      for (const c of await parseClubRanking(read(season, slalom ? files.clubSlalom : files.club))) {
        const k = clubKey(c.club);
        const id = CLUB_ALIASES[k] ?? EXTRA[k] ?? k;
        merged.set(id, (merged.get(id) ?? 0) + c.total);
      }
      const clubs = [...merged].map(([club, total]) => ({ club, total }));
      const badClubs = clubs.filter((c) => (lastTotals.get(c.club) ?? 0) !== c.total);
      console.log("   wg klubu przy starcie:", clubs.filter((c) => (clubTotals.get(c.club) ?? 0) === c.total).length, "wg ostatniego klubu:", clubs.length - badClubs.length, "z", clubs.length);
      report.push(...badClubs.map((c) => `   KLUB ${c.club}: oficjalnie ${c.total}, ostatni klub ${lastTotals.get(c.club)}, przy starcie ${clubTotals.get(c.club)}`));
      console.log(`${name}: zawodnicy zgodni ${official.length - bad.length}/${official.length}, kluby zgodne ${clubs.length - badClubs.length}/${clubs.length}`);
    }
  }
  report.push("", "POŁĄCZENI:", ...h.merges, "", "PODEJRZANI:", ...h.suspects);
  report.push("", "KLUBY:", ...[...h.clubNames].map(([k, v]) => `${k}\t${top(v)}`).sort());
  writeFileSync("data/raport.txt", report.join("\n"));
}
main();
