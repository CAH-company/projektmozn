import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Pills, Place, SeasonPills } from "@/components/ui";
import { number, plural, seasonLabel } from "@/lib/format";
import { GROUPS, groupAge, isGirls } from "@/lib/league/rules";
import { pickNumber, type SearchParams } from "@/lib/params";
import { getClubStandings, getSeasons, type Category } from "@/lib/server/queries";

export const metadata: Metadata = { title: "Ranking klubów" };

const SCOPES = [
  { id: "all", text: "Wszyscy", groups: GROUPS },
  { id: "dz", text: "Dziewczęta", groups: GROUPS.filter(isGirls) },
  { id: "ch", text: "Chłopcy", groups: GROUPS.filter((g) => !isGirls(g)) },
  ...[1, 3, 5, 7, 9, 11].map((g) => ({ id: `k${g}`, text: groupAge(g), groups: [g, g + 1] })),
];

export default async function Clubs({ searchParams }: { searchParams: SearchParams }) {
  const p = await searchParams;
  const seasons = await getSeasons();
  if (!seasons.length) return <Empty>Nie ma jeszcze żadnych wyników.</Empty>;
  const season = pickNumber(p.sezon, seasons.map((s) => s.year), seasons[0].year);
  const category: Category = p.typ === "sl" ? "sl" : "gen";
  const scopes = category === "sl" ? SCOPES.filter((s) => s.groups.some((g) => g > 4)) : SCOPES;
  const scope = scopes.find((s) => s.id === p.zakres) ?? scopes[0];
  const rows = await getClubStandings(season, category, scope.groups);
  const max = rows[0]?.total ?? 1;
  const url = (o: { sezon?: number; typ?: Category; zakres?: string }) =>
    `/kluby?sezon=${o.sezon ?? season}&typ=${o.typ ?? category}&zakres=${o.zakres ?? scope.id}`;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Ranking klubów {seasonLabel(season)}</h1>
      <div className="space-y-1">
        <SeasonPills seasons={seasons} active={season} href={(sezon) => url({ sezon })} />
        <Pills
          label="Klasyfikacja"
          items={[
            { text: "Generalka", active: category === "gen", href: url({ typ: "gen" }) },
            { text: "Slalom", active: category === "sl", href: url({ typ: "sl" }) },
          ]}
        />
        <Pills label="Zakres" items={scopes.map((s) => ({ text: s.text, active: s === scope, href: url({ zakres: s.id }) }))} />
      </div>
      <p className="text-sm text-mute">Suma zaliczonych punktów wszystkich zawodników klubu.</p>
      {!rows.length ? (
        <Empty>W tej klasyfikacji żaden klub nie ma jeszcze punktów.</Empty>
      ) : (
        <ol className="card divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="grid grid-cols-[2rem_1fr_auto] items-center gap-x-3 px-3 py-2.5">
              <Place n={r.place} />
              <div className="min-w-0">
                <Link href={`/klub/${r.slug}?sezon=${season}`} className="font-semibold hover:text-brand">
                  {r.name}
                </Link>
                <p className="text-sm text-mute">{plural(r.scorers, "punktujący", "punktujących", "punktujących")}</p>
                <div className="mt-1 h-1.5 rounded-r bg-brand" style={{ width: `${Math.max(1, (r.total / max) * 100)}%` }} />
              </div>
              <span className="num text-2xl font-bold">{number(r.total)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
