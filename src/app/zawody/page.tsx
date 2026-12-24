import type { Metadata } from "next";
import Link from "next/link";
import { Empty, SeasonPills } from "@/components/ui";
import { eventName, longDate, plural, seasonLabel } from "@/lib/format";
import { disciplineList } from "@/lib/league/rules";
import { pickNumber, type SearchParams } from "@/lib/params";
import { getEvents, getSeasons, type EventRow } from "@/lib/server/queries";

export const metadata: Metadata = { title: "Zawody" };

function List({ events }: { events: EventRow[] }) {
  return (
    <ul className="card divide-y divide-line">
      {events.map((e) => (
        <li key={e.id}>
          <Link href={`/zawody/${e.id}`} className="block px-4 py-3 hover:bg-snow">
            <span className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="font-head text-xl font-bold">
                {eventName(e)}, {e.place}
              </span>
              <span className="text-mute">{longDate(e.date)}</span>
            </span>
            <span className="text-sm text-mute">
              {disciplineList(e.disciplines)}, {plural(e.starters, "startujący", "startujących", "startujących")}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function Events({ searchParams }: { searchParams: SearchParams }) {
  const p = await searchParams;
  const seasons = await getSeasons();
  if (!seasons.length) return <Empty>Nie ma jeszcze żadnych zawodów.</Empty>;
  const season = pickNumber(p.sezon, seasons.map((s) => s.year), seasons[0].year);
  const events = await getEvents(season);
  const ofla = events.filter((e) => e.kind === "ofla");
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Zawody {seasonLabel(season)}</h1>
      <SeasonPills seasons={seasons} active={season} href={(s) => `/zawody?sezon=${s}`} />
      <List events={events.filter((e) => e.kind === "liga")} />
      {ofla.length > 0 && (
        <section>
          <h2 className="mt-8 text-2xl font-bold">Ogólnopolski Finał Lig Alpejskich</h2>
          <p className="mb-3 text-mute">Osobne zawody, bez punktów do Ligi MOZN.</p>
          <List events={ofla} />
        </section>
      )}
    </div>
  );
}
