import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClubLink, Empty, GroupPicker, Place } from "@/components/ui";
import { eventName, gap, longDate, plural, seasonLabel, time } from "@/lib/format";
import { DISCIPLINES, groupName } from "@/lib/league/rules";
import { pickNumber, type SearchParams } from "@/lib/params";
import { getEvent, getRaces, getResults } from "@/lib/server/queries";

type Props = { params: Promise<{ id: string }>; searchParams: SearchParams };

const load = async (params: Props["params"]) => {
  const id = Number((await params).id);
  return (Number.isSafeInteger(id) && id > 0 && id < 2 ** 31 && (await getEvent(id))) || notFound();
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const e = await load(params);
  return { title: `${eventName(e)}, ${e.place}` };
}

const STATUS = { OK: "", DNF: "nie ukończył(a)", DSQ: "dyskwalifikacja", DNS: "brak startu" };

export default async function EventPage({ params, searchParams }: Props) {
  const event = await load(params);
  const races = await getRaces(event.id);
  if (!races.length) return <Empty>Te zawody nie mają jeszcze wyników.</Empty>;
  const groups = races.map((r) => r.group_no);
  const group = pickNumber((await searchParams).gr, groups, groups.includes(7) ? 7 : groups[0]);
  const race = races.find((r) => r.group_no === group)!;
  const results = await getResults(race.id);
  const best = results.find((r) => r.place === 1)?.total ?? null;
  const twoRuns = results.some((r) => r.run2 != null);
  const started = results.filter((r) => r.status !== "DNS").length;
  const source = race.source_url;

  return (
    <div className="space-y-4">
      <div>
        <Link href={`/zawody?sezon=${event.season}`} className="text-brand underline-offset-2 hover:underline">
          Zawody {seasonLabel(event.season)}
        </Link>
        <h1 className="text-3xl font-bold">
          {eventName(event)}, {event.place}
        </h1>
        <p className="text-mute">{longDate(event.date)}</p>
      </div>
      <GroupPicker groups={groups} active={group} href={(g) => `/zawody/${event.id}?gr=${g}`} />
      <div>
        <h2 className="text-xl font-bold">{groupName(group)}</h2>
        <p className="text-sm text-mute">
          {DISCIPLINES[race.discipline]}, {plural(started, "startujący", "startujących", "startujących")}
          {race.gates ? `, ${plural(race.gates, "bramka", "bramki", "bramek")}` : ""}
          {race.setter ? `, ustawiacz: ${race.setter}` : ""}.
        </p>
        {race.from_ranking && (
          <p className="mt-1 text-sm">
            Czasów z tego wyścigu nie ma w plikach MOZN. Miejsca odtworzono z punktów w oficjalnym rankingu, więc widać tylko punktujących.
          </p>
        )}
      </div>
      <ol className="card divide-y divide-line">
        {results.map((r) => (
          <li key={r.slug} className={`grid grid-cols-[2rem_1fr_auto] items-center gap-x-3 px-3 py-2 ${r.place ? "" : "text-mute"}`}>
            <Place n={r.place} />
            <div className="min-w-0">
              <Link href={`/zawodnik/${r.slug}`} className="font-semibold hover:text-brand">
                {r.athlete}
              </Link>
              <p className="text-sm text-mute">
                {r.birth_year}, <ClubLink name={r.club} slug={r.club_slug} />
              </p>
              {twoRuns && r.place && (
                <p className="num text-sm text-mute">
                  {time(r.run1)} + {time(r.run2)}
                </p>
              )}
            </div>
            <div className="text-right">
              {r.place ? (
                <>
                  {r.total != null && (
                    <p className="num text-xl leading-tight font-bold">
                      {time(r.total)} <span className="text-sm font-semibold text-mute">{gap(r.total, best)}</span>
                    </p>
                  )}
                  {event.kind === "liga" && <p className="text-sm text-mute">{plural(r.points, "punkt", "punkty", "punktów")}</p>}
                </>
              ) : (
                <p className="text-sm">
                  {STATUS[r.status]}
                  {r.note ? `, ${r.note}` : ""}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
      {source && (
        <a href={source} rel="noreferrer" className="inline-block text-brand underline underline-offset-2">
          Oryginalny PDF na mozn.pl
        </a>
      )}
    </div>
  );
}
