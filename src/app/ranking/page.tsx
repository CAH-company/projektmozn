import type { Metadata } from "next";
import Link from "next/link";
import { SeasonSelect, Segments, Tabs } from "@/components/filters";
import { ClubLink, Empty, Name, PageHead, Place } from "@/components/ui";
import { CATEGORIES, GENDERS, genderOf, groupsOf, pickCategory, pickGender, shortYears } from "@/lib/filters";
import { plural, seasonLabel } from "@/lib/format";
import { bestOf, LETTERS, SL_BEST_OF } from "@/lib/league/rules";
import { rank, yearPlaces } from "@/lib/league/standings";
import { pickNumber, type SearchParams } from "@/lib/params";
import { getGroupEvents, getGroupPoints, getSeasons, getStandings } from "@/lib/server/queries";

export const metadata: Metadata = { title: "Ranking indywidualny" };

export default async function Ranking({ searchParams }: { searchParams: SearchParams }) {
  const p = await searchParams;
  const seasons = await getSeasons();
  if (!seasons.length) return <Empty>Nie ma jeszcze żadnych wyników.</Empty>;
  const season = pickNumber(p.sezon, seasons.map((s) => s.year), seasons[0].year);
  const typ = pickCategory(p.typ);
  const plec = pickGender(p.plec, "dz");
  const letters = typ === "sl" ? LETTERS.slice(2) : LETTERS;
  const kat = letters.find((l) => l === p.kat) ?? "C";
  const groups = groupsOf(kat, plec);
  const [raw, points, events] = await Promise.all([
    getStandings(season, typ, groups),
    getGroupPoints(season, typ, groups),
    getGroupEvents(season, typ, groups),
  ]);
  const rows = plec === "w" ? rank(raw, (r) => r.total) : raw;
  const inYear = yearPlaces(rows);
  const finished = seasons.find((s) => s.year === season)!.finished;
  const best = typ === "sl" ? SL_BEST_OF : bestOf(season, groups[0], events.length, finished);
  const pts = new Map(points.map((x) => [`${x.athlete_id}-${x.no}`, x.points]));
  const url = (o: object) => `/ranking?${new URLSearchParams({ sezon: String(season), typ, plec, kat, ...o })}`;
  const cols = "grid [grid-template-columns:repeat(var(--n),minmax(0,1fr))] md:[grid-template-columns:repeat(var(--n),2.1rem)]";
  const line = "grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 md:grid-cols-[2rem_minmax(0,1fr)_auto_3.5rem] lg:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_auto_3.5rem]";

  return (
    <>
      <PageHead
        title="Ranking"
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
              options={LETTERS.map((l) => ({
                text: l, sub: shortYears(season, l), href: url({ kat: l }), active: l === kat, disabled: !letters.includes(l),
              }))}
            />
        </div>

          <h2 className="text-lg md:text-xl">
            Junior {kat}, {GENDERS.find((g) => g.id === plec)!.text.toLowerCase()}
          </h2>

          <p className="mt-1 text-sm text-mute">
            {typ === "gs"
              ? "Suma punktów ze wszystkich gigantów. To zestawienie nieoficjalne, regulamin zna tylko generalkę i slalom."
              : `${finished ? "Liczyło" : "Liczy"} się ${best} najlepszych startów. Przekreślone punkty nie wchodzą do sumy.`}
            {plec === "w" && " Miejsca na wspólnej liście wynikają z sumy punktów, w lidze dziewczęta i chłopcy mają osobne rankingi."}
          </p>

        <div className="results" style={{ "--n": events.length } as React.CSSProperties}>
          {!rows.length ? (
            <Empty>W tej klasyfikacji nikt nie ma jeszcze punktów.</Empty>
          ) : (
            <div className="sheet">
              <div className={`${line} sticky top-16 z-10 border-b border-line bg-snow py-1.5 text-sm font-semibold text-mute`}>
                <span className="col-span-2 max-md:hidden">Zawodnik</span>
                <span className="max-lg:hidden">Klub</span>
                <div className={`${cols} text-center max-md:col-start-2 max-md:col-end-4`} aria-label="Numery edycji">
                  {events.map((e) => (
                    <Link key={e.no} href={`/zawody/${e.id}?kat=${kat}&plec=${plec}`} title={`Edycja ${e.no}, ${e.place}`} prefetch={false} className="hover:text-brand">
                      {e.no}
                    </Link>
                  ))}
                </div>
                <span className="text-right max-md:hidden">Suma</span>
              </div>
              <ol key={`${season}${typ}${plec}${kat}`} className="stagger divide-y divide-line">
                {rows.map((r, i) => (
                  <li key={r.athlete_id} style={{ "--i": i } as React.CSSProperties} className={`${line} gap-y-1 py-2 transition-colors hover:bg-snow`}>
                    <Place n={r.place} />
                    <div className="min-w-0 max-md:col-start-2 max-md:row-start-1">
                      <Link href={`/zawodnik/${r.slug}`} prefetch={false} className="hover:text-brand">
                        <Name>{r.athlete}</Name>
                      </Link>
                      <p className="text-sm text-mute">
                        {r.birth_year}, {inYear.get(r.athlete_id)}. w roczniku
                        <span className="lg:hidden">
                          , <ClubLink name={r.club} slug={r.club_slug} />
                        </span>
                        {plec === "w" && (genderOf(r.group_no) === "dz" ? ", dziewczęta" : ", chłopcy")}
                      </p>
                    </div>
                    <span className="text-sm max-lg:hidden">
                      <ClubLink name={r.club} slug={r.club_slug} />
                    </span>
                    <div className={`${cols} text-center text-sm max-md:[font-stretch:78%] max-md:col-start-2 max-md:col-end-4 max-md:row-start-2`} aria-label="Punkty w edycjach">
                      {events.map((e) => {
                        const v = pts.get(`${r.athlete_id}-${e.no}`);
                        if (v === undefined) return <span key={e.no} aria-hidden />;
                        const top = v >= 60;
                        return (
                          <span key={e.no} className={!r.counted.includes(e.no) ? `text-mute ${v ? "line-through" : ""}` : top ? "font-bold text-brand" : "font-semibold"}>
                            {v}
                          </span>
                        );
                      })}
                    </div>
                    <span className="text-right text-xl font-bold max-md:col-start-3 max-md:row-start-1 md:text-lg">{r.total}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          <p className="mt-2 text-sm text-mute">
            {plural(rows.length, "zawodnik z punktami", "zawodników z punktami", "zawodników z punktami")}. Cyfry nad kolumnami to numery edycji.
          </p>
        </div>
      </div>
    </>
  );
}
