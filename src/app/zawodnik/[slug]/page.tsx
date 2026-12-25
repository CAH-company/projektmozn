import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Tabs, SeasonSelect } from "@/components/filters";
import { FormChart, type FormPoint } from "@/components/form-chart";
import { Empty, Figures, PageHead, Place } from "@/components/ui";
import { CATEGORIES, genderOf } from "@/lib/filters";
import { decimal, eventName, gap, plural, seasonLabel, shortDate, time } from "@/lib/format";
import { DISCIPLINES, groupFor, groupLetter, groupYears, isSlalom, junior } from "@/lib/league/rules";
import { pickNumber, type SearchParams } from "@/lib/params";
import { getAthlete, getAthleteStandings, getAthleteStarts, getSeasons, type AthleteStart } from "@/lib/server/queries";
import { lossPct, summarize } from "@/lib/stats";

type Props = { params: Promise<{ slug: string }>; searchParams: SearchParams };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = (await getAthlete((await params).slug)) ?? notFound();
  return { title: a.name };
}

const STATUS = { OK: "", DNF: "nie ukończył(a)", DSQ: "dyskwalifikacja", DNS: "brak startu" };
const TYPES = [
  { id: "all", text: "Wszystkie", test: () => true },
  { id: "gs", text: "Gigant", test: (s: AthleteStart) => s.discipline === "GS" },
  { id: "sl", text: "Slalom", test: (s: AthleteStart) => isSlalom(s.discipline) },
];

function History({ starts }: { starts: AthleteStart[] }) {
  const line =
    "grid grid-cols-[2rem_minmax(0,1fr)_auto_2rem] gap-x-3 px-4 md:grid-cols-[2rem_minmax(0,1fr)_6rem_6rem_6rem_5rem_4rem_3rem]";
  return (
    <div className="sheet">
      <div className={`${line} border-b border-line bg-snow py-1.5 text-sm font-semibold text-mute`}>
        <span className="col-start-2">Zawody</span>
        <span className="text-right max-md:hidden">1. przejazd</span>
        <span className="text-right max-md:hidden">2. przejazd</span>
        <span className="text-right">Czas</span>
        <span className="text-right max-md:hidden">Strata</span>
        <span className="text-right max-md:hidden">Strata %</span>
        <span className="text-right">Pkt</span>
      </div>
      <ol className="stagger divide-y divide-line">
        {starts.map((s, i) => {
          const loss = lossPct(s);
          const cell = "text-right max-md:hidden";
          return (
            <li key={s.event_id} style={{ "--i": i } as React.CSSProperties} className={`${line} items-center py-2 transition-colors hover:bg-snow ${s.place ? "" : "text-mute"}`}>
              <Place n={s.place} />
              <div className="min-w-0">
                <Link href={`/zawody/${s.event_id}?kat=${groupLetter(s.group_no)}&plec=${genderOf(s.group_no)}`} prefetch={false} className="font-bold hover:text-brand">
                  {eventName(s)}, {s.venue}
                </Link>
                <p className="text-sm text-mute">
                  {shortDate(s.date)}, {DISCIPLINES[s.discipline].toLowerCase()}
                  {s.place ? `, ${s.starters} na starcie` : ""}
                </p>
              </div>
              {s.place ? (
                <>
                  <span className={cell}>{s.run2 != null ? time(s.run1) : ""}</span>
                  <span className={cell}>{s.run2 != null ? time(s.run2) : ""}</span>
                  <div className="text-right text-lg leading-tight font-bold">
                    {s.total != null && time(s.total)}
                    {s.total != null && <span className="block text-sm font-semibold text-mute md:hidden">{gap(s.total, s.best) || "zwycięstwo"}</span>}
                  </div>
                  <span className={`${cell} font-semibold text-mute`}>{gap(s.total, s.best)}</span>
                  <span className={`${cell} text-mute`}>{loss ? decimal(loss) : ""}</span>
                  <span className="text-right font-bold">{s.kind === "liga" ? s.points : ""}</span>
                  {s.total != null && s.run2 != null && (
                    <p className="col-start-2 col-end-5 text-sm md:hidden">
                      {time(s.run1)} + {time(s.run2)}
                    </p>
                  )}
                </>
              ) : (
                <span className="col-span-2 text-right text-sm md:col-span-6">{STATUS[s.status]}</span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default async function AthletePage({ params, searchParams }: Props) {
  const athlete = (await getAthlete((await params).slug)) ?? notFound();
  const p = await searchParams;
  const [all, standings, league] = await Promise.all([getAthleteStarts(athlete.id), getAthleteStandings(athlete.id), getSeasons()]);
  const seasons = [...new Set(all.map((s) => s.season))];
  const season = pickNumber(p.sezon, seasons, 0);
  const type = TYPES.find((t) => t.id === p.typ) ?? TYPES[0];
  const inSeason = all.filter((s) => !season || s.season === season);
  const starts = inSeason.filter(type.test);
  const st = summarize(starts);
  const latest = all.find((s) => s.club);
  const last = all.find((s) => s.kind === "liga" && s.status !== "DNS");
  const nowYear = league[0]?.year ?? all[0]?.season;
  const nowGroup = nowYear ? groupFor(nowYear, athlete.birth_year, athlete.girl) : null;
  const now = standings.find((s) => s.season === nowYear && s.category === "gen");
  const age = new Date().getFullYear() - athlete.birth_year;
  const facts: { label: string; value: React.ReactNode; note?: React.ReactNode }[] = [
    { label: "Wiek", value: plural(age, "rok", "lata", "lat"), note: `rocznik ${athlete.birth_year}` },
    {
      label: "Kategoria",
      value: nowGroup ? junior(nowGroup) : "poza ligą",
      note: nowGroup ? `roczniki ${groupYears(nowYear, nowGroup).join("–")}` : `w sezonie ${seasonLabel(nowYear)}`,
    },
    {
      label: "Klub",
      value: latest?.club_slug ? (
        <Link href={`/klub/${latest.club_slug}`} className="link">
          {latest.club}
        </Link>
      ) : (
        "bez klubu"
      ),
      note: latest && latest.season !== nowYear ? `ostatnio w sezonie ${seasonLabel(latest.season)}` : undefined,
    },
    {
      label: `Generalka ${seasonLabel(nowYear)}`,
      value: now ? (
        <Link href={`/ranking?sezon=${nowYear}&kat=${groupLetter(now.group_no)}&plec=${genderOf(now.group_no)}`} className="link">
          {now.place}. miejsce
        </Link>
      ) : (
        "bez punktów"
      ),
      note: now && `na ${now.size} w kategorii, ${now.total} pkt`,
    },
    {
      label: `Wśród rocznika ${athlete.birth_year}`,
      value: now ? `${now.year_place}. miejsce` : "bez punktów",
      note: now && `na ${now.year_size} z punktami`,
    },
    {
      label: "Ostatni start",
      value: last ? (
        <Link href={`/zawody/${last.event_id}?kat=${groupLetter(last.group_no)}&plec=${genderOf(last.group_no)}`} className="link">
          {last.place ? `${last.place}. miejsce` : STATUS[last.status]}
        </Link>
      ) : (
        "brak"
      ),
      note: last && `${eventName(last)}, ${shortDate(last.date)}`,
    },
  ];
  const url = (o: object) => `/zawodnik/${athlete.slug}?${new URLSearchParams({ sezon: String(season || "all"), typ: type.id, ...o })}`;
  const form: FormPoint[] = starts
    .filter((s) => s.kind === "liga")
    .reverse()
    .map((s) => ({
      label: `${eventName(s)} ${seasonLabel(s.season)}`,
      season: seasonLabel(s.season),
      place: s.status === "OK" ? s.place : null,
      mark: s.status === "OK" ? "place" : s.status,
      detail: `${DISCIPLINES[s.discipline].toLowerCase()}${s.place ? `, ${s.starters} na starcie` : ""}`,
    }));
  const compare = TYPES.slice(1).map((t) => ({ ...t, s: summarize(inSeason.filter(t.test)) })).filter((x) => x.s.starts);
  const ranks = seasons.map((y) => ({ year: y, rows: standings.filter((s) => s.season === y) })).filter((x) => x.rows.length && (!season || x.year === season));

  return (
    <>
      <PageHead title={athlete.name} />

      <div className="wrap space-y-10 pt-4">
        <dl className="sheet grid grid-cols-2 gap-px bg-line md:grid-cols-3" aria-label="Obecnie">
          {facts.map((f) => (
            <div key={f.label} className="bg-white px-4 py-2.5">
              <dt className="text-sm text-mute">{f.label}</dt>
              <dd className="text-lg leading-snug font-bold">
                {f.value}
                {f.note && <span className="block text-sm font-normal text-mute">{f.note}</span>}
              </dd>
            </div>
          ))}
        </dl>

        <section className="space-y-4" aria-labelledby="starty">
          <h2 id="starty" className="text-2xl">
            Starty
          </h2>
          <div className="flex flex-wrap items-end justify-between gap-x-6 border-b border-line">
            <Tabs label="Konkurencja" options={TYPES.map((t) => ({ text: t.text, href: url({ typ: t.id }), active: t === type }))} />
            <div className="pb-2">
              <SeasonSelect
                light
                options={[
                  { text: "Wszystkie sezony", href: url({ sezon: "all" }), active: !season },
                  ...seasons.map((y) => ({ text: `Sezon ${seasonLabel(y)}`, href: url({ sezon: y }), active: y === season })),
                ]}
              />
            </div>
          </div>
          <div className="results space-y-10" key={`${season}${type.id}`}>
            {!starts.length && <Empty>Brak startów dla tego wyboru.</Empty>}
            {form.length > 0 && (
              <div>
                <h3 className="text-xl">Zajmowane miejsca</h3>
                <FormChart points={form} />
              </div>
            )}
            {starts.length > 0 && (
              <div>
                <h3 className="mb-3 text-xl">Historia startów</h3>
                {seasons
                  .filter((y) => starts.some((s) => s.season === y))
                  .map((y, n) => {
                    const list = starts.filter((s) => s.season === y);
                    return (
                      <details key={y} open={n === 0} className="group/season border-b border-line">
                        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 font-bold hover:text-brand [&::-webkit-details-marker]:hidden">
                          <CaretDownIcon size={18} weight="bold" className="-rotate-90 text-mute transition-transform group-open/season:rotate-0" aria-hidden />
                          {seasonLabel(y)}
                          <span className="font-normal text-mute">{plural(list.length, "start", "starty", "startów")}</span>
                        </summary>
                        <History starts={list} />
                      </details>
                    );
                  })}
              </div>
            )}
            {st.starts > 0 && (
              <div className="space-y-6">
                <h3 className="text-xl">Statystyki</h3>
                <Figures
                  items={[
                    { value: st.wins, label: "wygranych" },
                    { value: st.podiums, label: "razy na podium" },
                    { value: st.bestPlace ?? "–", label: "najlepsze miejsce" },
                    { value: decimal(st.avgPlace), label: "średnie miejsce" },
                    { value: `${Math.round(st.finishRate!)}%`, label: "ukończonych startów" },
                    { value: st.avgLoss == null ? "–" : `${decimal(st.avgLoss)}%`, label: "średnia strata do zwycięzcy" },
                  ]}
                />
                  {compare.length > 0 && (
                    <div>
                      <h4 className="mb-2 font-bold">Gigant i slalom</h4>
                      <table className="w-full text-right">
                        <thead className="border-b border-line text-sm text-mute">
                          <tr>
                            <th className="py-1.5 text-left font-semibold">Konkurencja</th>
                            <th className="font-semibold">Starty</th>
                            <th className="font-semibold">Śr. miejsce</th>
                            <th className="font-semibold">Podia</th>
                            <th className="font-semibold">Śr. strata</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {compare.map((x) => (
                            <tr key={x.id}>
                              <th className="py-2.5 text-left font-bold">{x.text}</th>
                              <td>{x.s.starts}</td>
                              <td className="font-bold">{decimal(x.s.avgPlace)}</td>
                              <td>{x.s.podiums}</td>
                              <td>{x.s.avgLoss == null ? "–" : `${decimal(x.s.avgLoss)}%`}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
              </div>
            )}
          </div>
        </section>

        {ranks.length > 0 && (
          <section>
            <h2 className="mb-3 text-xl">Rankingi sezon po sezonie</h2>
            <table className="sheet w-[calc(100%+2rem)] text-center md:w-full">
              <thead className="bg-snow text-sm text-mute">
                <tr>
                  <th className="px-4 py-2 text-left font-semibold">Sezon</th>
                  {CATEGORIES.map((c) => (
                    <th key={c.id} className="px-2 font-semibold">
                      {c.text}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {ranks.map((x) => (
                  <tr key={x.year}>
                    <th className="px-4 py-2.5 text-left">
                      {seasonLabel(x.year)}
                      <span className="block text-sm font-normal text-mute">{junior(x.rows[0].group_no)}</span>
                    </th>
                    {CATEGORIES.map((c) => {
                      const r = x.rows.find((s) => s.category === c.id);
                      return (
                        <td key={c.id}>
                          {r ? (
                            <Link
                              href={`/ranking?sezon=${x.year}&typ=${c.id}&kat=${groupLetter(r.group_no)}&plec=${genderOf(r.group_no)}`}
                              prefetch={false}
                              title={`${r.place}. z ${plural(r.size, "zawodnika", "zawodników", "zawodników")}`}
                              className="inline-flex flex-col items-center hover:text-brand"
                            >
                              <Place n={r.place} />
                              <span className="text-sm text-mute">{r.total} pkt</span>
                            </Link>
                          ) : (
                            <span className="text-mute">–</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <p className="text-sm text-mute">Wykres i statystyki obejmują edycje ligi. Starty w OFLA są tylko w historii.</p>
      </div>
    </>
  );
}
