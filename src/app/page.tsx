import Link from "next/link";
import { Place, SearchForm } from "@/components/ui";
import { eventName, longDate, number, plural, seasonLabel } from "@/lib/format";
import { disciplineList, GROUPS, groupAge, isGirls } from "@/lib/league/rules";
import { getClubStandings, getLatestEvent, getLeaders, getWinners } from "@/lib/server/queries";

const More = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="font-medium text-brand underline-offset-2 hover:underline">
    {children}
  </Link>
);

export default async function Home() {
  const event = await getLatestEvent();
  if (!event) return <SearchForm />;
  const [winners, clubs, leaders] = await Promise.all([
    getWinners(event.id),
    getClubStandings(event.season, "gen", GROUPS),
    getLeaders(event.season),
  ]);

  return (
    <div className="space-y-10">
      <section className="-mx-4 -mt-6 bg-brand px-4 py-9 text-white md:mx-0 md:mt-0 md:rounded-xl md:px-8">
        <h1 className="text-4xl leading-tight font-bold md:text-5xl">Znajdź zawodnika Ligi MOZN</h1>
        <p className="mt-2 mb-5 max-w-prose">Starty, statystyki i rankingi od sezonu 2020/21.</p>
        <div className="max-w-xl">
          <SearchForm />
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-2xl font-bold">
            Ostatnie zawody: {eventName(event)}, {event.place}
          </h2>
          <More href={`/zawody/${event.id}`}>Pełne wyniki</More>
        </div>
        <p className="mb-3 text-mute">
          {longDate(event.date)}, {plural(event.starters, "startujący", "startujących", "startujących")}.{" "}
          {disciplineList(event.disciplines)}.
        </p>
        <ul className="grid gap-x-6 sm:grid-cols-2">
          {winners.map((w) => (
            <li key={`${w.group_no}-${w.slug}`} className="flex items-baseline gap-3 border-b border-line py-2">
              <Link href={`/zawody/${event.id}?gr=${w.group_no}`} className="w-28 shrink-0 text-sm text-mute hover:text-brand">
                {groupAge(w.group_no)} {isGirls(w.group_no) ? "dz." : "chł."}
              </Link>
              <span className="min-w-0">
                <Link href={`/zawodnik/${w.slug}`} className="font-semibold hover:text-brand">
                  {w.athlete}
                </Link>{" "}
                <span className="text-sm text-mute">{w.club}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-10 md:grid-cols-2">
        <section>
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="text-2xl font-bold">Kluby {seasonLabel(event.season)}</h2>
            <More href="/kluby">Cały ranking</More>
          </div>
          <ol className="card divide-y divide-line">
            {clubs.slice(0, 8).map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-3 py-2">
                <Place n={c.place} />
                <Link href={`/klub/${c.slug}`} className="min-w-0 flex-1 font-semibold hover:text-brand">
                  {c.name}
                </Link>
                <span className="num text-xl font-bold">{number(c.total)}</span>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="text-2xl font-bold">Liderzy {seasonLabel(event.season)}</h2>
            <More href="/ranking">Cały ranking</More>
          </div>
          <ul className="card divide-y divide-line">
            {leaders.map((l) => (
              <li key={`${l.group_no}-${l.slug}`} className="flex items-baseline gap-3 px-3 py-2">
                <Link href={`/ranking?gr=${l.group_no}`} className="w-24 shrink-0 text-sm text-mute hover:text-brand">
                  {groupAge(l.group_no)} {isGirls(l.group_no) ? "dz." : "chł."}
                </Link>
                <Link href={`/zawodnik/${l.slug}`} className="min-w-0 flex-1 font-semibold hover:text-brand">
                  {l.athlete}
                </Link>
                <span className="num text-lg font-bold">{l.total}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
