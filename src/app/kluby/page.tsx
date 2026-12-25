import type { Metadata } from "next";
import Link from "next/link";
import { SeasonSelect, Segments, Tabs } from "@/components/filters";
import { Empty, PageHead, Place } from "@/components/ui";
import { CATEGORIES, GENDERS, groupsOf, pickCategory, pickGender } from "@/lib/filters";
import { number, plural, seasonLabel } from "@/lib/format";
import { LETTERS } from "@/lib/league/rules";
import { pickNumber, type SearchParams } from "@/lib/params";
import { getClubStandings, getSeasons } from "@/lib/server/queries";

export const metadata: Metadata = { title: "Ranking klubów" };

export default async function Clubs({ searchParams }: { searchParams: SearchParams }) {
  const p = await searchParams;
  const seasons = await getSeasons();
  if (!seasons.length) return <Empty>Nie ma jeszcze żadnych wyników.</Empty>;
  const season = pickNumber(p.sezon, seasons.map((s) => s.year), seasons[0].year);
  const typ = pickCategory(p.typ);
  const plec = pickGender(p.plec, "w");
  const letters = typ === "sl" ? LETTERS.slice(2) : LETTERS;
  const kat = letters.find((l) => l === p.kat) ?? "all";
  const rows = await getClubStandings(season, typ, (kat === "all" ? letters : [kat]).flatMap((l) => groupsOf(l, plec)));
  const max = rows[0]?.total ?? 1;
  const url = (o: object) => `/kluby?${new URLSearchParams({ sezon: String(season), typ, plec, kat, ...o })}`;

  return (
    <>
      <PageHead
        title="Kluby"
        aside={
          <SeasonSelect
            options={seasons.map((s) => ({ text: `Sezon ${seasonLabel(s.year)}`, href: url({ sezon: s.year }), active: s.year === season }))}
          />
        }
      />
      <div className="wrap space-y-3 pt-1">
        <div className="flex flex-wrap gap-x-12 border-b border-line">
          <Tabs label="Klasyfikacja" options={CATEGORIES.map((c) => ({ text: c.text, href: url({ typ: c.id }), active: c.id === typ }))} />
          <Tabs label="Płeć" options={GENDERS.map((g) => ({ text: g.text, href: url({ plec: g.id }), active: g.id === plec }))} />
        </div>
        <div className="sticky top-0 z-20 -mx-4 bg-white px-4 py-2 md:mx-0 md:px-0">
            <Segments
              label="Junior"
              showLabel
              options={[
                { text: "A–F", href: url({ kat: "all" }), active: kat === "all" },
                ...LETTERS.map((l) => ({ text: l, href: url({ kat: l }), active: l === kat, disabled: !letters.includes(l) })),
              ]}
            />
        </div>
        <p className="text-sm text-mute">
          Suma zaliczonych punktów zawodników klubu.{typ === "gs" && " Zestawienie giganta jest nieoficjalne."}
        </p>
        <div className="results">
          {!rows.length ? (
            <Empty>W tej klasyfikacji żaden klub nie ma jeszcze punktów.</Empty>
          ) : (
            <ol key={`${season}${typ}${plec}${kat}`} className="sheet stagger divide-y divide-line">
              {rows.map((r, i) => (
                <li key={r.id} style={{ "--i": i } as React.CSSProperties} className="grid grid-cols-[2rem_minmax(0,1fr)_4rem] items-center gap-x-3 px-4 py-2.5 transition-colors hover:bg-snow md:grid-cols-[2rem_16rem_minmax(0,1fr)_5rem]">
                  <Place n={r.place} />
                  <div className="min-w-0">
                    <Link href={`/klub/${r.slug}?sezon=${season}`} prefetch={false} className="font-bold hover:text-brand">
                      {r.name}
                    </Link>
                    <p className="text-sm text-mute">{plural(r.scorers, "punktujący", "punktujących", "punktujących")}</p>
                  </div>
                  <div className="max-md:col-start-2 max-md:row-start-2 max-md:mt-1.5">
                    <div className="grow h-1.5 bg-brand md:h-3" style={{ width: `${Math.max(0.5, (r.total / max) * 100)}%`, "--i": i } as React.CSSProperties} />
                  </div>
                  <span className="text-right text-xl font-bold max-md:row-start-1 max-md:col-start-3">{number(r.total)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </>
  );
}
