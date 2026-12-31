import Link from "next/link";
import { EventLink, JuniorPicker, JuniorProvider, Podiums, Ranking, type Person } from "@/components/home-board";
import { Place, SearchForm } from "@/components/ui";
import { Welcome } from "@/components/welcome";
import { yearsLabel } from "@/lib/filters";
import { eventName, longDate, number, plural, seasonLabel, time } from "@/lib/format";
import { disciplineList, groupLetter, GROUPS, isGirls, LETTERS } from "@/lib/league/rules";
import { getClubStandings, getLatestEvent, getLeaders, getPodiums } from "@/lib/server/queries";

export default async function Home() {
  const event = await getLatestEvent();
  const [podiums, clubs, leaders] = event
    ? await Promise.all([getPodiums(event.id), getClubStandings(event.season, "gen", GROUPS), getLeaders(event.season)])
    : [[], [], []];
  const person = (r: (typeof podiums)[number] | (typeof leaders)[number], value: string): Person => ({
    letter: groupLetter(r.group_no), girl: isGirls(r.group_no), place: r.place, athlete: r.athlete, slug: r.slug, club: r.club, value,
  });
  const juniors = event ? LETTERS.map((letter) => ({ letter, years: yearsLabel(event.season, letter) })) : [];
  const max = clubs[0]?.total ?? 1;

  return (
    <>
      <Welcome />
      <div className="bg-night text-white">
        <div className="wrap grid items-center gap-x-10 gap-y-4 pt-3 pb-6 md:grid-cols-2 md:pt-8 md:pb-10">
          <h1 className="text-[1.75rem] md:text-[2.75rem]">Wyniki Ligi MOZN</h1>
          <SearchForm />
        </div>
      </div>

      {event && (
        <JuniorProvider initial={podiums.some((p) => groupLetter(p.group_no) === "C") ? "C" : groupLetter(podiums[0]?.group_no ?? 7)}>
          <div className="wrap space-y-14 pt-8 md:space-y-20 md:pt-12">
            <section>
              <h2 className="text-2xl md:text-3xl">
                Ostatnie zawody: {eventName(event)}, {event.place}
              </h2>
              <p className="mt-1.5 mb-3 text-mute">
                {longDate(event.date)}, {plural(event.starters, "startujący", "startujących", "startujących")}. {disciplineList(event.disciplines)}.
              </p>
              <JuniorPicker juniors={juniors} />
              <Podiums people={podiums.map((p) => person(p, p.total == null ? "" : time(p.total)))} />
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
                <EventLink id={event.id} />
                <Link href={`/zawody/${event.id}?widok=trasy`} className="link inline-flex min-h-11 items-center">
                  Trasy i godziny startu
                </Link>
              </div>
            </section>

            <section>
              <h2 className="text-2xl md:text-3xl">Ranking zawodników {seasonLabel(event.season)}</h2>
              <p className="mt-1.5 mb-3 text-mute">Punkty w generalce, pierwsza piątka w kategorii.</p>
              <JuniorPicker juniors={juniors} />
              <Ranking people={leaders.map((l) => person(l, number(l.total)))} />
            </section>

            <section>
              <h2 className="text-2xl md:text-3xl">Ranking klubów {seasonLabel(event.season)}</h2>
              <p className="mt-1.5 mb-3 border-b border-line pb-3 text-mute">Suma punktów wszystkich zawodników klubu.</p>
              <ol className="gap-x-10 md:columns-2">
                {clubs.slice(0, 10).map((c) => (
                  <li key={c.id} className="flex break-inside-avoid items-center gap-3 border-b border-line py-2.5">
                    <Place n={c.place} />
                    <div className="min-w-0 flex-1">
                      <Link href={`/klub/${c.slug}`} prefetch={false} className="font-bold hover:text-brand">
                        {c.name}
                      </Link>
                      <div className="mt-1.5 h-1.5 bg-brand" style={{ width: `${Math.max(1, (c.total / max) * 100)}%` }} />
                    </div>
                    <span className="w-14 text-right text-lg font-bold">{number(c.total)}</span>
                  </li>
                ))}
              </ol>
              <Link href="/kluby" className="link mt-3 inline-flex min-h-11 items-center">
                Cały ranking klubów
              </Link>
            </section>
          </div>
        </JuniorProvider>
      )}
    </>
  );
}
