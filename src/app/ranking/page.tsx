import type { Metadata } from "next";
import Link from "next/link";
import { ClubLink, Empty, GroupPicker, Pills, Place, SeasonPills } from "@/components/ui";
import { roman, seasonLabel } from "@/lib/format";
import { bestOf, DISCIPLINES, GROUPS, groupName, SL_BEST_OF } from "@/lib/league/rules";
import { pickNumber, type SearchParams } from "@/lib/params";
import { getGroupEvents, getGroupPoints, getSeasons, getStandings, type Category } from "@/lib/server/queries";

export const metadata: Metadata = { title: "Ranking indywidualny" };

export default async function Ranking({ searchParams }: { searchParams: SearchParams }) {
  const p = await searchParams;
  const seasons = await getSeasons();
  if (!seasons.length) return <Empty>Nie ma jeszcze żadnych wyników.</Empty>;
  const season = pickNumber(p.sezon, seasons.map((s) => s.year), seasons[0].year);
  const category: Category = p.typ === "sl" ? "sl" : "gen";
  const groups = category === "sl" ? GROUPS.slice(4) : GROUPS;
  const group = pickNumber(p.gr, groups, 7);
  const [rows, points, events] = await Promise.all([
    getStandings(season, category, group),
    getGroupPoints(season, category, group),
    getGroupEvents(season, category, group),
  ]);
  const finished = seasons.find((s) => s.year === season)!.finished;
  const best = category === "sl" ? SL_BEST_OF : bestOf(season, group, events.length, finished);
  const byAthlete = new Map(points.map((x) => [`${x.athlete_id}-${x.no}`, x.points]));
  const url = (o: { sezon?: number; typ?: Category; gr?: number }) =>
    `/ranking?sezon=${o.sezon ?? season}&typ=${o.typ ?? category}&gr=${o.gr ?? group}`;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Ranking indywidualny {seasonLabel(season)}</h1>
      <div className="space-y-1">
        <SeasonPills seasons={seasons} active={season} href={(sezon) => url({ sezon })} />
        <Pills
          label="Klasyfikacja"
          items={[
            { text: "Generalka", active: category === "gen", href: url({ typ: "gen" }) },
            { text: "Slalom", active: category === "sl", href: url({ typ: "sl", gr: Math.max(5, group) }) },
          ]}
        />
        <GroupPicker groups={groups} active={group} href={(gr) => url({ gr })} />
      </div>
      <div>
        <h2 className="text-xl font-bold">{groupName(group)}</h2>
        <p className="text-sm text-mute">
          {finished ? "Liczyło" : "Liczy"} się {best} najlepszych startów. Przekreślone punkty nie wchodzą do sumy.
        </p>
      </div>
      {!rows.length ? (
        <Empty>W tej klasyfikacji nikt nie ma jeszcze punktów.</Empty>
      ) : (
        <ol className="card divide-y divide-line">
          {rows.map((r) => (
            <li key={r.athlete_id} className="grid grid-cols-[2rem_1fr_auto] items-center gap-x-3 px-3 py-2.5">
              <Place n={r.place} />
              <div className="min-w-0">
                <Link href={`/zawodnik/${r.slug}`} className="font-semibold hover:text-brand">
                  {r.athlete}
                </Link>
                <p className="text-sm text-mute">
                  {r.birth_year}, <ClubLink name={r.club} slug={r.club_slug} />
                </p>
              </div>
              <span className="num text-2xl font-bold">{r.total}</span>
              <ul className="col-start-2 col-end-4 mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm" aria-label="Punkty w edycjach">
                {events.map((e) => {
                  const v = byAthlete.get(`${r.athlete_id}-${e.no}`);
                  const counted = r.counted.includes(e.no);
                  return (
                    <li key={e.no} title={DISCIPLINES[e.discipline]} className={v ? "" : "text-mute/70"}>
                      <Link href={`/zawody/${e.id}?gr=${group}`} className="hover:text-brand">
                        <span className="text-mute">{roman(e.no)}</span>{" "}
                        {v && !counted ? <s className="num text-mute">{v}</s> : <span className="num font-semibold">{v ?? "–"}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
