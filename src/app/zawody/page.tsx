import { CaretRightIcon } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { SeasonSelect, Tabs } from "@/components/filters";
import { Empty, FilterRow, PageHead } from "@/components/ui";
import { eventName, plural, seasonLabel } from "@/lib/format";
import { disciplineList, isSlalom } from "@/lib/league/rules";
import { pickNumber, type SearchParams } from "@/lib/params";
import { getEvents, getSeasons, type EventRow } from "@/lib/server/queries";

export const metadata: Metadata = { title: "Zawody" };

const MONTH = new Intl.DateTimeFormat("pl-PL", { month: "short", timeZone: "UTC" });

function List({ events }: { events: EventRow[] }) {
  if (!events.length) return <Empty>W tym sezonie nie było takich zawodów.</Empty>;
  return (
    <ul className="stagger divide-y divide-line">
      {events.map((e, i) => (
        <li key={e.id} style={{ "--i": i } as React.CSSProperties}>
          <Link href={`/zawody/${e.id}`} prefetch={false} className="group grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-4 py-3">
            <span className="border-r border-line pr-3 text-center leading-none">
              <span className="block text-2xl font-bold">{Number(e.date.slice(8))}</span>
              <span className="text-sm text-mute">{MONTH.format(new Date(`${e.date}T00:00:00Z`))}</span>
            </span>
            <span className="min-w-0">
              <span className="block text-lg leading-tight font-bold group-hover:text-brand">
                {eventName(e)}, {e.place}
              </span>
              <span className="text-sm text-mute">
                {disciplineList(e.disciplines)}, {plural(e.starters, "startujący", "startujących", "startujących")}
              </span>
            </span>
            <CaretRightIcon size={20} weight="bold" className="text-mute transition-transform group-hover:translate-x-1 group-hover:text-brand" aria-hidden />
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
  const typ = p.typ === "gs" || p.typ === "sl" || p.typ === "psl" ? p.typ : "all";
  const events = (await getEvents(season)).filter((e) => e.disciplines.length).filter((e) =>
    typ === "gs" ? e.disciplines.includes("GS") : typ === "sl" ? e.disciplines.some(isSlalom) : typ === "psl" ? e.disciplines.includes("PSL") : true,
  );
  const ofla = events.filter((e) => e.kind === "ofla");
  const url = (o: object) => `/zawody?${new URLSearchParams({ sezon: String(season), typ, ...o })}`;
  return (
    <>
      <PageHead title="Zawody">Wyniki, trasy i godziny startu.</PageHead>
      <FilterRow>
        <SeasonSelect options={seasons.map((s) => ({ text: seasonLabel(s.year), href: url({ sezon: s.year }), active: s.year === season }))} />
        <Tabs
          label="Konkurencja"
          options={[
            { text: "Razem", href: url({ typ: "all" }), active: typ === "all" },
            { text: "Gigant", href: url({ typ: "gs" }), active: typ === "gs" },
            { text: "Slalom", href: url({ typ: "sl" }), active: typ === "sl" },
            { text: "Równoległy", href: url({ typ: "psl" }), active: typ === "psl" },
          ]}
        />
      </FilterRow>
      <div className="wrap pt-3">
        <div className="results space-y-10" key={`${season}${typ}`}>
          <List events={events.filter((e) => e.kind === "liga")} />
          {!events.length && <Empty>W tym sezonie nie było takich zawodów.</Empty>}
          {ofla.length > 0 && (
            <section>
              <h2 className="text-2xl">Ogólnopolski Finał Lig Alpejskich</h2>
              <p className="mt-1 mb-3 text-mute">Osobne zawody, bez punktów do Ligi MOZN.</p>
              <List events={ofla} />
            </section>
          )}
        </div>
      </div>
    </>
  );
}
