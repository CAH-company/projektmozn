import { FilePdfIcon } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bracket } from "@/components/bracket";
import { Courses } from "@/components/course";
import { Tabs } from "@/components/filters";
import { ClubLink, Empty, FilterRow, GenderTabs, Name, PageHead, Place } from "@/components/ui";
import { GENDERS, genderOf, groupsOf, pickGender, yearsLabel } from "@/lib/filters";
import { eventName, gap, longDate, plural, time } from "@/lib/format";
import { disciplineList, DISCIPLINES, groupLetter, groupName, LETTERS } from "@/lib/league/rules";
import type { SearchParams } from "@/lib/params";
import { getBrackets, getEvent, getRaces, getResults, type RaceRow, type ResultRow } from "@/lib/server/queries";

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

/** Czas przejazdu; najlepszy w grupie jest wyróżniony. */
function RunTime({ t, pos }: { t: number | null; pos: number | null }) {
  if (t == null) return <span className="text-mute">–</span>;
  return (
    <>
      <span className={pos === 1 ? "font-bold text-brand" : "font-semibold"}>{time(t)}</span>
      <span className="text-sm text-mute max-md:hidden md:block">{pos}. czas</span>
    </>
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
    ? "md:grid-cols-[2rem_2.5rem_minmax(0,1fr)_7rem_7rem_5.5rem_5rem_2.5rem] lg:grid-cols-[2rem_2.5rem_minmax(0,1.1fr)_minmax(0,1fr)_7rem_7rem_5.5rem_6rem_2.5rem]"
    : "md:grid-cols-[2rem_2.5rem_minmax(0,1fr)_7rem_5rem_2.5rem] lg:grid-cols-[2rem_2.5rem_minmax(0,1.1fr)_minmax(0,1fr)_7rem_6rem_2.5rem]";
  const line = `grid grid-cols-[2rem_minmax(0,1fr)_auto_2rem] gap-x-3 ${cols}`;
  return (
    <div>
      <div className={`${line} sticky top-[57px] z-10 border-b border-[#9fb2c8] bg-white py-2 text-sm font-semibold text-mute`}>
        <span />
        <span className="max-md:hidden">{rows.some((r) => r.bib) ? "Nr" : ""}</span>
        <span>Zawodnik</span>
        <span className="max-lg:hidden">Klub</span>
        {twoRuns && <span className="text-right max-md:hidden">1. przejazd</span>}
        {twoRuns && <span className="text-right max-md:hidden">2. przejazd</span>}
        <span className="text-right">{leader ? "Czas" : ""}</span>
        <span className="text-right max-md:hidden">{leader ? "Strata" : ""}</span>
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
              className={`${line} items-center py-2 ${r.place ? "" : "text-mute"}`}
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
                  {mixed && <span className="block">{`${r.place ? `${r.place}. wśród ` : ""}${genderOf(r.group_no) === "dz" ? (r.place ? "dziewcząt" : "dziewczęta") : r.place ? "chłopców" : "chłopcy"}`}</span>}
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
                <p className="col-start-2 col-end-5 mt-1 grid grid-cols-2 gap-x-3 text-sm md:hidden">
                  {([1, 2] as const).map((n) => (
                    <span key={n}>
                      <span className="mr-1.5 text-mute">{n}. przejazd</span>
                      <RunTime t={n === 1 ? r.run1 : r.run2} pos={n === 1 ? pos1(r.run1) : pos2(r.run2)} />
                    </span>
                  ))}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Wyścigi, które jechały po tej samej trasie, np. juniorzy A–C. */
function programme(races: RaceRow[]) {
  const out: { races: RaceRow[]; key: string }[] = [];
  for (const r of races) {
    const key = JSON.stringify([r.discipline, r.runs, r.courses]);
    const same = out.find((x) => x.key === key);
    if (same) same.races.push(r);
    else out.push({ key, races: [r] });
  }
  const minutes = (x: { races: RaceRow[] }) => {
    const [h, m] = (x.races[0].courses[0]?.start ?? "99:0").split(":").map(Number);
    return h * 60 + m;
  };
  return out.sort((a, b) => minutes(a) - minutes(b));
}

function Programme({ races }: { races: RaceRow[] }) {
  const parts = programme(races);
  if (!races.some((r) => r.courses.length)) return <Empty>Organizator nie podał tras tych zawodów.</Empty>;
  return (
    <div className="divide-y divide-line">
      {parts.map((x) => {
        const letters = LETTERS.filter((l) => x.races.some((r) => groupLetter(r.group_no) === l));
        return (
          <section key={x.key} className="grid gap-x-10 gap-y-4 py-7 first:pt-2 md:grid-cols-[13rem_minmax(0,1fr)]">
            <div>
              <h2 className="text-xl md:text-2xl">{DISCIPLINES[x.races[0].discipline]}</h2>
              <p className="mt-1 text-mute">Junior {letters.join(", ")}</p>
            </div>
            {x.races[0].courses.length ? (
              <Courses courses={x.races[0].courses} runs={x.races[0].runs} />
            ) : (
              <p className="text-mute">Brak danych o trasie.</p>
            )}
          </section>
        );
      })}
    </div>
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
  const ids = shown.map((r) => r.id);
  const [results, brackets] = await Promise.all([getResults(ids), getBrackets(ids)]);
  // Wspólna lista ma sens tylko wtedy, gdy obie grupy mają czasy z tej samej konkurencji.
  const mixed =
    shown.length === 2 && shown[0].discipline === shown[1].discipline && shown.every((r) => r.discipline !== "PSL" && !r.from_ranking);
  const lists = mixed ? [shown] : shown.map((r) => [r]);
  const view = p.widok === "trasy" ? "trasy" : "wyniki";
  const start = programme(races)[0].races[0].courses[0]?.start;
  const url = (o: object) => `/zawody/${event.id}?${new URLSearchParams({ plec, kat, ...(view === "trasy" && { widok: view }), ...o })}`;
  const sources = [...new Set(shown.flatMap((r) => r.source_url ?? []))];

  return (
    <>
      <PageHead
        title={`${eventName(event)}, ${event.place}`}
        facts={[
          { label: "Data", value: longDate(event.date) },
          ...(start ? [{ label: "Pierwszy start", value: start }] : []),
          { label: "Na starcie", value: plural(event.starters, "osoba", "osoby", "osób") },
          { label: "Konkurencje", value: <span className="text-base leading-snug">{disciplineList(event.disciplines)}</span> },
        ]}
      />
      <FilterRow>
        <Tabs
          label="Widok"
          options={[
            { text: "Wyniki", href: url({ widok: "wyniki" }), active: view === "wyniki" },
            { text: "Trasy", href: url({ widok: "trasy" }), active: view === "trasy" },
          ]}
        />
        {view === "wyniki" && (
          <GenderTabs>
            <Tabs label="Płeć" options={GENDERS.map((g) => ({ text: g.text, href: url({ plec: g.id }), active: g.id === plec }))} />
          </GenderTabs>
        )}
      </FilterRow>
      {view === "wyniki" && (
        <FilterRow sticky>
          <Tabs
            fill
            label="Kategoria"
            options={LETTERS.map((l) => ({
              text: `Junior ${l}`, sub: yearsLabel(event.season, l), href: url({ kat: l }), active: l === kat, disabled: !letters.includes(l),
            }))}
          />
        </FilterRow>
      )}
      <div className="wrap pt-6">
        {view === "trasy" ? (
          <div className="results">
            <Programme races={races} />
          </div>
        ) : (
        <div className="results space-y-12" key={`${plec}${kat}`}>
          {!shown.length && <Empty>Ta grupa nie startowała w tych zawodach.</Empty>}
          {lists.map((group) => {
            const bracket = brackets.get(group[0].id);
            const rows = results.filter((r) => group.some((g) => g.group_no === r.group_no));
            return (
              <section key={group[0].id} className="space-y-4">
                <div>
                  <h2 className="text-xl md:text-2xl">{mixed ? `Junior ${kat}, wszyscy` : groupName(group[0].group_no)}</h2>
                  <p className="mt-0.5 text-mute">
                    {DISCIPLINES[group[0].discipline]}, {group[0].from_ranking
                      ? plural(rows.length, "punktujący", "punktujących", "punktujących")
                      : plural(rows.filter((r) => r.status !== "DNS").length, "startujący", "startujących", "startujących")}
                  </p>
                </div>
                <div className="pb-4 md:max-w-2xl">
                  <Courses courses={group[0].courses} runs={group[0].runs} />
                </div>
                {mixed && <p className="text-sm text-mute">Wspólna kolejność według czasu, pod klubem miejsce w swojej grupie.</p>}
                {bracket && (
                  <>
                    <p className="text-sm text-mute">Przy przegranym jest strata do rywala w sekundach. Wskaż zawodnika, aby zobaczyć jego drogę w drabince.</p>
                    <Bracket rounds={bracket} label={groupName(group[0].group_no)} />
                    <h3 className="pt-2 text-lg">Miejsca i punkty</h3>
                  </>
                )}
                {group[0].from_ranking && !bracket && (
                  <p className="text-sm">
                    {group[0].discipline === "PSL" ? "Organizator nie podał, kto z kim jechał w parach." : "Czasów z tego wyścigu nie ma w plikach MOZN."} Miejsca odtworzono z punktów w oficjalnym rankingu, więc widać tylko punktujących.
                  </p>
                )}
                <Results rows={rows} mixed={mixed} points={event.kind === "liga"} />
              </section>
            );
          })}
          {sources.map((s) => (
            <a key={s} href={s} rel="noreferrer" className="link inline-flex min-h-11 items-center gap-2">
              <FilePdfIcon size={22} aria-hidden />
              Oryginalny plik na mozn.pl
            </a>
          ))}
        </div>
        )}
      </div>
    </>
  );
}
