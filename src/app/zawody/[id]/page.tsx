import { CalendarBlankIcon, FilePdfIcon, FlagPennantIcon, PathIcon, UsersThreeIcon } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventTrack } from "@/components/course";
import { Segments, Tabs } from "@/components/filters";
import { ClubLink, Empty, Name, PageHead, Place } from "@/components/ui";
import { GENDERS, genderOf, groupsOf, pickGender, shortYears } from "@/lib/filters";
import { eventName, gap, longDate, plural, seasonLabel, time } from "@/lib/format";
import { DISCIPLINES, groupLetter, groupName, isSlalom, LETTERS } from "@/lib/league/rules";
import type { SearchParams } from "@/lib/params";
import { getEvent, getRaces, getResults, type RaceRow, type ResultRow } from "@/lib/server/queries";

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

/** pozycja czasu wśród wszystkich czasów przejazdu */
const runRank = (rows: ResultRow[], key: "run1" | "run2") => {
  const times = rows.flatMap((r) => r[key] ?? []).sort((a, b) => a - b);
  return (t: number | null) => (t == null ? null : times.indexOf(t) + 1);
};

function RunTime({ t, pos }: { t: number | null; pos: number | null }) {
  if (t == null) return <span className="text-mute">–</span>;
  return (
    <span className={pos === 1 ? "font-bold text-brand" : ""}>
      {time(t)} <span className="text-mute">({pos})</span>
    </span>
  );
}

function Results({ rows, mixed, points }: { rows: ResultRow[]; mixed: boolean; points: boolean }) {
  const best = Math.min(...rows.flatMap((r) => (r.place && r.total ? [r.total] : [])));
  const leader = Number.isFinite(best) ? best : null;
  const twoRuns = rows.some((r) => r.run2 != null);
  const last = Math.max(1, ...rows.flatMap((r) => (r.place && r.total && leader ? [r.total - leader] : [])));
  const pos1 = runRank(rows, "run1");
  const pos2 = runRank(rows, "run2");
  const order = mixed
    ? [...rows].sort((a, b) => (a.place ? 0 : 1) - (b.place ? 0 : 1) || (a.total ?? Infinity) - (b.total ?? Infinity))
    : rows;
  const cols = twoRuns
    ? "md:grid-cols-[2rem_2.5rem_minmax(0,1fr)_7rem_7rem_5.5rem_5rem_2.5rem] lg:grid-cols-[2rem_2.5rem_minmax(0,1.1fr)_minmax(0,1fr)_7rem_7rem_5.5rem_6rem_2.5rem]"
    : "md:grid-cols-[2rem_2.5rem_minmax(0,1fr)_7rem_5rem_2.5rem] lg:grid-cols-[2rem_2.5rem_minmax(0,1.1fr)_minmax(0,1fr)_7rem_10rem_2.5rem]";
  const line = `grid grid-cols-[2rem_minmax(0,1fr)_auto_2rem] gap-x-3 px-4 ${cols}`;
  return (
    <div className="sheet">
      <div className={`${line} sticky top-16 z-10 border-b border-line bg-snow py-1.5 text-sm font-semibold text-mute`}>
        <span />
        <span className="max-md:hidden">Nr</span>
        <span>Zawodnik</span>
        <span className="max-lg:hidden">Klub</span>
        {twoRuns && <span className="text-right max-md:hidden">1. przejazd</span>}
        {twoRuns && <span className="text-right max-md:hidden">2. przejazd</span>}
        <span className="text-right">Czas</span>
        <span className="text-right max-md:hidden">Strata</span>
        <span className="text-right">{points ? "Pkt" : ""}</span>
      </div>
      <ol className="stagger divide-y divide-line">
        {order.map((r, i) => {
          const place = mixed && r.place && r.total != null ? order.findIndex((x) => x.total === r.total) + 1 : r.place;
          const diff = gap(r.total, leader);
          return (
            <li
              key={`${r.group_no}-${r.slug}`}
              style={{ "--i": i } as React.CSSProperties}
              className={`${line} items-center py-2 transition-colors hover:bg-snow ${r.place ? "" : "text-mute"}`}
            >
              <Place n={place} />
              <span className="text-mute max-md:hidden">{r.bib}</span>
              <div className="min-w-0">
                <Link href={`/zawodnik/${r.slug}`} prefetch={false} className="hover:text-brand">
                  <Name>{r.athlete}</Name>
                </Link>
                <p className="text-sm text-mute">
                  {r.birth_year}
                  <span className="lg:hidden">
                    , <ClubLink name={r.club} slug={r.club_slug} />
                  </span>
                  {mixed && `, ${r.place ? `${r.place}. ` : ""}${genderOf(r.group_no) === "dz" ? "dziewczęta" : "chłopcy"}`}
                </p>
              </div>
              <span className="text-sm max-lg:hidden">
                <ClubLink name={r.club} slug={r.club_slug} />
              </span>
              {twoRuns && (
                <>
                  <span className="text-right max-md:hidden">
                    <RunTime t={r.run1} pos={pos1(r.run1)} />
                  </span>
                  <span className="text-right max-md:hidden">
                    <RunTime t={r.run2} pos={pos2(r.run2)} />
                  </span>
                </>
              )}
              {r.place ? (
                <>
                  <div className={`text-right leading-tight font-bold ${place && place <= 3 ? "text-xl" : "text-base"}`}>
                    {r.total != null && time(r.total)}
                    <span className="block text-sm font-semibold text-mute md:hidden">{diff || "\u00a0"}</span>
                  </div>
                  <span className="text-right font-semibold text-mute max-md:hidden">
                    {diff}
                    {r.total != null && leader != null && r.total > leader && (
                      <span className="mt-1 block h-1 bg-snow" aria-hidden>
                        <span className="block h-full bg-[#7fb0ea]" style={{ width: `${((r.total - leader) / last) * 100}%` }} />
                      </span>
                    )}
                  </span>
                  <span className="text-right font-bold">{points ? r.points : ""}</span>
                </>
              ) : (
                <span className="col-span-2 text-right text-sm md:col-span-3">
                  {STATUS[r.status]}
                  {r.note ? `, ${r.note}` : ""}
                </span>
              )}
              {twoRuns && (
                <p className="col-start-2 col-end-5 mt-0.5 flex flex-wrap gap-x-4 text-sm md:hidden">
                  {twoRuns && (
                    <>
                      <span>
                        <span className="text-mute">1.</span> <RunTime t={r.run1} pos={pos1(r.run1)} />
                      </span>
                      <span>
                        <span className="text-mute">2.</span> <RunTime t={r.run2} pos={pos2(r.run2)} />
                      </span>
                    </>
                  )}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function RaceInfo({ race, started }: { race: RaceRow; started: number }) {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-mute">
      <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
        <PathIcon size={18} aria-hidden />
        {DISCIPLINES[race.discipline]}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <UsersThreeIcon size={18} aria-hidden />
        {plural(started, "startujący", "startujących", "startujących")}
      </span>
      {race.gates && (
        <span className="inline-flex items-center gap-1.5">
          <FlagPennantIcon size={18} aria-hidden />
          {plural(race.gates, "bramka", "bramki", "bramek")}
          {race.setter && `, ustawiacz ${race.setter}`}
        </span>
      )}
    </p>
  );
}

export default async function EventPage({ params, searchParams }: Props) {
  const event = await load(params);
  const p = await searchParams;
  const races = await getRaces(event.id);
  if (!races.length) return <Empty>Te zawody nie mają jeszcze wyników.</Empty>;
  const letters = LETTERS.filter((l) => races.some((r) => groupLetter(r.group_no) === l));
  const kat = letters.find((l) => l === p.kat) ?? (letters.includes("C") ? "C" : letters[0]);
  const plec = pickGender(p.plec, "dz");
  const shown = races.filter((r) => groupsOf(kat, plec).includes(r.group_no));
  const results = await getResults(shown.map((r) => r.id));
  // Wspólna lista ma sens tylko wtedy, gdy obie grupy mają czasy z tej samej konkurencji.
  const mixed =
    shown.length === 2 && shown[0].discipline === shown[1].discipline && shown.every((r) => r.discipline !== "PSL" && !r.from_ranking);
  const slalom = shown.some((r) => isSlalom(r.discipline));
  const lists = mixed ? [shown] : shown.map((r) => [r]);
  const url = (o: object) => `/zawody/${event.id}?${new URLSearchParams({ plec, kat, ...o })}`;
  const sources = [...new Set(shown.flatMap((r) => r.source_url ?? []))];

  return (
    <>
      <PageHead title={`${eventName(event)}, ${event.place}`} aside={<EventTrack key={String(slalom)} slalom={slalom} className="w-80 shrink-0 max-md:hidden" />}>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <CalendarBlankIcon size={18} className="text-ice" aria-hidden />
            {longDate(event.date)}
          </span>
          <Link href={`/zawody?sezon=${event.season}`} className="underline underline-offset-3 hover:text-ice focus-visible:outline-ice">
            Wszystkie zawody {seasonLabel(event.season)}
          </Link>
        </span>
      </PageHead>
      <div className="wrap space-y-3 pt-1">
          <div className="border-b border-line">
            <Tabs label="Płeć" options={GENDERS.map((g) => ({ text: g.text, href: url({ plec: g.id }), active: g.id === plec }))} />
          </div>
          <div className="sticky top-0 z-20 -mx-4 bg-white px-4 py-2 md:mx-0 md:px-0">
          <Segments
            label="Junior"
            showLabel
            options={LETTERS.map((l) => ({
              text: l, sub: shortYears(event.season, l), href: url({ kat: l }), active: l === kat, disabled: !letters.includes(l),
            }))}
          />
          </div>
        <div className="results space-y-10" key={`${plec}${kat}`}>
          {!shown.length && <Empty>Ta grupa nie startowała w tych zawodach.</Empty>}
          {lists.map((group) => {
            const rows = results.filter((r) => group.some((g) => g.group_no === r.group_no));
            return (
              <section key={group[0].id} className="space-y-3">
                <h2 className="text-xl">{mixed ? `Junior ${kat}, wszyscy` : groupName(group[0].group_no)}</h2>
                <RaceInfo race={group[0]} started={rows.filter((r) => r.status !== "DNS").length} />
                {mixed && <p className="text-sm text-mute">Wspólna kolejność według czasu. Miejsce w swojej grupie jest przy klubie.</p>}
                {group[0].from_ranking && (
                  <p className="text-sm">
                    Czasów z tego wyścigu nie ma w plikach MOZN. Miejsca odtworzono z punktów w oficjalnym rankingu, więc widać tylko punktujących.
                  </p>
                )}
                <Results rows={rows} mixed={mixed} points={event.kind === "liga"} />
              </section>
            );
          })}
          {sources.map((s) => (
            <a key={s} href={s} rel="noreferrer" className="link inline-flex min-h-11 items-center gap-2">
              <FilePdfIcon size={22} aria-hidden />
              Oryginalny PDF na mozn.pl
            </a>
          ))}
        </div>
      </div>
    </>
  );
}
