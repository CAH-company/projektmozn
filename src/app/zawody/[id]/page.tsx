import { CalendarBlankIcon, FilePdfIcon, FlagPennantIcon, PathIcon, UsersThreeIcon } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Segments } from "@/components/filters";
import { ClubLink, Empty, Name, PageHead, Place } from "@/components/ui";
import { GENDERS, genderOf, groupsOf, pickGender, shortYears } from "@/lib/filters";
import { eventName, gap, longDate, plural, seasonLabel, time } from "@/lib/format";
import { DISCIPLINES, groupLetter, groupName, LETTERS } from "@/lib/league/rules";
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
  const pos1 = runRank(rows, "run1");
  const pos2 = runRank(rows, "run2");
  const order = mixed
    ? [...rows].sort((a, b) => (a.place ? 0 : 1) - (b.place ? 0 : 1) || (a.total ?? Infinity) - (b.total ?? Infinity))
    : rows;
  const cols = twoRuns
    ? "md:grid-cols-[2rem_2.5rem_minmax(0,1fr)_7.5rem_7.5rem_6rem_5rem_3rem]"
    : "md:grid-cols-[2rem_2.5rem_minmax(0,1fr)_7rem_5rem_3rem]";
  const line = `grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-x-3 px-4 ${cols}`;
  return (
    <div className="sheet">
      <div className={`${line} sticky top-0 z-10 border-b border-line bg-snow py-2 text-sm font-semibold text-mute max-md:hidden`}>
        <span />
        <span>Nr</span>
        <span>Zawodnik</span>
        {twoRuns && <span className="text-right">1. przejazd</span>}
        {twoRuns && <span className="text-right">2. przejazd</span>}
        <span className="text-right">Czas</span>
        <span className="text-right">Strata</span>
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
              className={`${line} items-center py-2.5 transition-colors hover:bg-snow ${r.place ? "" : "text-mute"}`}
            >
              <Place n={place} />
              <span className="text-mute max-md:hidden">{r.bib}</span>
              <div className="min-w-0">
                <Link href={`/zawodnik/${r.slug}`} prefetch={false} className="hover:text-brand">
                  <Name>{r.athlete}</Name>
                </Link>
                <p className="text-sm text-mute">
                  {r.birth_year}, <ClubLink name={r.club} slug={r.club_slug} />
                  {mixed && `, ${r.place ? `${r.place}. ` : ""}${genderOf(r.group_no) === "dz" ? "dziewczęta" : "chłopcy"}`}
                </p>
              </div>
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
                  <div className="text-right text-lg leading-tight font-bold">
                    {r.total != null && time(r.total)}
                    <span className="block text-sm font-semibold text-mute md:hidden">{diff || (points ? plural(r.points, "pkt", "pkt", "pkt") : "")}</span>
                  </div>
                  <span className="text-right font-semibold text-mute max-md:hidden">{diff}</span>
                  <span className="text-right font-bold max-md:hidden">{points ? r.points : ""}</span>
                </>
              ) : (
                <span className="text-right text-sm md:col-span-3">
                  {STATUS[r.status]}
                  {r.note ? `, ${r.note}` : ""}
                </span>
              )}
              {(twoRuns || (points && r.place)) && (
                <p className="col-start-2 col-end-4 mt-0.5 flex flex-wrap gap-x-4 text-sm md:hidden">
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
                  {points && r.place && diff && <span className="ml-auto font-semibold text-mute">{r.points} pkt</span>}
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
  const lists = mixed ? [shown] : shown.map((r) => [r]);
  const url = (o: object) => `/zawody/${event.id}?${new URLSearchParams({ plec, kat, ...o })}`;
  const sources = [...new Set(shown.flatMap((r) => r.source_url ?? []))];

  return (
    <>
      <PageHead title={`${eventName(event)}, ${event.place}`}>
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
      <div className="wrap space-y-5 pt-4">
        <div className="grid gap-2">
          <div className="md:max-w-md">
            <Segments label="Płeć" options={GENDERS.map((g) => ({ text: g.text, href: url({ plec: g.id }), active: g.id === plec }))} />
          </div>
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
