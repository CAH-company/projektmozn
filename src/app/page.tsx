import { ArrowRightIcon, CalendarBlankIcon, UsersThreeIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { Course, CourseStrip } from "@/components/course";
import { PairTable } from "@/components/pair-table";
import { Place, SearchForm } from "@/components/ui";
import { genderOf } from "@/lib/filters";
import { eventName, gap, longDate, number, plural, seasonLabel, time } from "@/lib/format";
import { disciplineList, groupLetter, GROUPS } from "@/lib/league/rules";
import { getClubStandings, getLatestEvent, getLeaders, getWinners } from "@/lib/server/queries";

const More = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="link group inline-flex min-h-11 items-center gap-1.5">
    {children}
    <ArrowRightIcon size={18} weight="bold" className="transition-transform group-hover:translate-x-1" aria-hidden />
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
  const cat = (g: number) => `kat=${groupLetter(g)}&plec=${genderOf(g)}`;

  return (
    <>
      <section className="relative overflow-hidden bg-night text-white">
        <div className="wrap relative pt-4 pb-4 md:py-10">
          <Course className="absolute top-0 right-4 h-full max-md:hidden" />
          <div className="relative max-w-xl">
            <h1 className="text-3xl md:text-5xl">Wyniki Ligi MOZN</h1>
            <p className="mt-2 mb-4 max-w-sm md:text-lg text-white/85">Każdy start, czas i punkt od sezonu 2020/21.</p>
            <SearchForm />
          </div>
        </div>
        <CourseStrip className="w-full pb-4 md:hidden" />
      </section>

      <div className="wrap space-y-12 pt-8">
        <section>
          <h2 className="text-2xl md:text-3xl">
            {eventName(event)}, {event.place}
          </h2>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-mute">
            <span className="inline-flex items-center gap-1.5">
              <CalendarBlankIcon size={18} aria-hidden />
              {longDate(event.date)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <UsersThreeIcon size={18} aria-hidden />
              {plural(event.starters, "startujący", "startujących", "startujących")}
            </span>
          </p>
          <p className="mt-1 mb-3 text-mute">{disciplineList(event.disciplines)}. Zwycięzcy kategorii:</p>
          <PairTable
            wide
            rows={winners.map((w) => ({
              ...w,
              value: w.total == null ? "" : time(w.total),
              note: w.total != null && w.second != null ? `${gap(w.second, w.total) || "+0,00"} nad 2.` : undefined,
            }))}
            href={(g) => `/zawody/${event.id}?kat=${groupLetter(g)}&plec=w`}
          />
          <More href={`/zawody/${event.id}`}>Wszystkie czasy</More>
        </section>

        <div className="grid gap-12 md:grid-cols-2 md:gap-10">
          <section>
            <h2 className="mb-3 text-2xl">Liderzy {seasonLabel(event.season)}</h2>
            <PairTable
              rows={leaders.map((l) => ({ ...l, value: plural(l.total, "punkt", "punkty", "punktów") }))}
              href={(g) => `/ranking?${cat(g)}`}
            />
            <More href="/ranking">Ranking indywidualny</More>
          </section>
          <section>
            <h2 className="mb-3 text-2xl">Kluby {seasonLabel(event.season)}</h2>
            <ol className="sheet stagger divide-y divide-line">
              {clubs.slice(0, 8).map((c, i) => (
                <li key={c.id} style={{ "--i": i } as React.CSSProperties} className="flex items-center gap-3 px-4 py-2.5">
                  <Place n={c.place} />
                  <Link href={`/klub/${c.slug}`} prefetch={false} className="min-w-0 flex-1 font-bold hover:text-brand">
                    {c.name}
                  </Link>
                  <span className="text-lg font-bold">{number(c.total)}</span>
                </li>
              ))}
            </ol>
            <More href="/kluby">Ranking klubów</More>
          </section>
        </div>
      </div>
    </>
  );
}
