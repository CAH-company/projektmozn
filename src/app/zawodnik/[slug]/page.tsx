import { ShieldChevronIcon } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Segments, SeasonSelect } from "@/components/filters";
import { FormChart, type FormPoint } from "@/components/form-chart";
import { Empty, Figures, PageHead, Place } from "@/components/ui";
import { CATEGORIES, genderOf } from "@/lib/filters";
import { decimal, eventName, gap, plural, seasonLabel, shortDate, time } from "@/lib/format";
import { DISCIPLINES, groupLetter, isSlalom, junior } from "@/lib/league/rules";
import { pickNumber, type SearchParams } from "@/lib/params";
import { getAthlete, getAthleteStandings, getAthleteStarts, type AthleteStart } from "@/lib/server/queries";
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
    "grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-x-3 px-4 md:grid-cols-[2rem_minmax(0,1fr)_6rem_6rem_6rem_5rem_4rem_3rem]";
  return (
    <div className="sheet">
      <div className={`${line} border-b border-line bg-snow py-2 text-sm font-semibold text-mute max-md:hidden`}>
        <span className="col-start-2">Zawody</span>
        <span className="text-right">1. przejazd</span>
        <span className="text-right">2. przejazd</span>
        <span className="text-right">Czas</span>
        <span className="text-right">Strata</span>
        <span className="text-right">Strata %</span>
        <span className="text-right">Pkt</span>
      </div>
      <ol className="stagger divide-y divide-line">
        {starts.map((s, i) => {
          const loss = lossPct(s);
          const cell = "text-right max-md:hidden";
          return (
            <li key={s.event_id} style={{ "--i": i } as React.CSSProperties} className={`${line} items-center py-2.5 transition-colors hover:bg-snow ${s.place ? "" : "text-mute"}`}>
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
                    {s.total != null ? time(s.total) : <span className="text-sm font-semibold md:hidden">{s.points} pkt</span>}
                    {s.total != null && <span className="block text-sm font-semibold text-mute md:hidden">{gap(s.total, s.best) || "zwycięstwo"}</span>}
                  </div>
                  <span className={`${cell} font-semibold text-mute`}>{gap(s.total, s.best)}</span>
                  <span className={`${cell} text-mute`}>{loss ? decimal(loss) : ""}</span>
                  <span className={`${cell} font-bold`}>{s.kind === "liga" ? s.points : ""}</span>
                  {s.total != null && (
                    <p className="col-start-2 col-end-4 flex flex-wrap gap-x-4 text-sm md:hidden">
                      {s.run2 != null && (
                        <span>
                          {time(s.run1)} + {time(s.run2)}
                        </span>
                      )}
                      {s.kind === "liga" && <span className="ml-auto font-semibold text-mute">{s.points} pkt</span>}
                    </p>
                  )}
                </>
              ) : (
                <span className="text-right text-sm md:col-span-6">{STATUS[s.status]}</span>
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
  const [all, standings] = await Promise.all([getAthleteStarts(athlete.id), getAthleteStandings(athlete.id)]);
  const seasons = [...new Set(all.map((s) => s.season))];
  const season = pickNumber(p.sezon, seasons, 0);
  const type = TYPES.find((t) => t.id === p.typ) ?? TYPES[0];
  const inSeason = all.filter((s) => !season || s.season === season);
  const starts = inSeason.filter(type.test);
  const st = summarize(starts);
  const maxSpread = Math.max(1, ...st.spread.map((x) => x.count));
  const latest = all.find((s) => s.club);
  const url = (o: object) => `/zawodnik/${athlete.slug}?${new URLSearchParams({ sezon: String(season || "all"), typ: type.id, ...o })}`;
  const form: FormPoint[] = [...starts].reverse().map((s) => {
    const loss = s.status === "OK" ? lossPct(s) : null;
    return {
      label: `${eventName(s)} ${seasonLabel(s.season)}`,
      season: seasonLabel(s.season),
      loss,
      mark: s.status !== "OK" ? s.status : loss == null ? "none" : "time",
      detail: `${DISCIPLINES[s.discipline].toLowerCase()}${s.place ? `, ${s.place}. miejsce` : ""}`,
    };
  });
  const compare = TYPES.slice(1).map((t) => ({ ...t, s: summarize(inSeason.filter(t.test)) })).filter((x) => x.s.starts);
  const ranks = seasons.map((y) => ({ year: y, rows: standings.filter((s) => s.season === y) })).filter((x) => x.rows.length && (!season || x.year === season));

  return (
    <>
      <PageHead
        title={athlete.name}
        aside={
          <SeasonSelect
            options={[
              { text: "Wszystkie sezony", href: url({ sezon: "all" }), active: !season },
              ...seasons.map((y) => ({ text: `Sezon ${seasonLabel(y)}`, href: url({ sezon: y }), active: y === season })),
            ]}
          />
        }
      >
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>Rocznik {athlete.birth_year}</span>
          {all[0] && <span>{junior(all[0].group_no)}</span>}
          {latest?.club_slug && (
            <Link href={`/klub/${latest.club_slug}`} className="inline-flex items-center gap-1.5 underline underline-offset-3 hover:text-ice focus-visible:outline-ice">
              <ShieldChevronIcon size={18} className="text-ice" aria-hidden />
              {latest.club}
            </Link>
          )}
        </span>
      </PageHead>

      <div className="wrap space-y-10 pt-4">
        <section className="space-y-4" aria-label="Statystyki">
          <div className="md:max-w-md">
            <Segments label="Konkurencja" options={TYPES.map((t) => ({ text: t.text, href: url({ typ: t.id }), active: t === type }))} />
          </div>
          <div className="results space-y-4" key={`${season}${type.id}`}>
            {!st.starts ? (
              <Empty>Brak startów w lidze dla tego wyboru.</Empty>
            ) : (
              <>
                <Figures
                  items={[
                    { value: decimal(st.avgPlace), label: "średnie miejsce" },
                    { value: st.bestPlace ?? "–", label: "najlepsze miejsce" },
                    { value: st.starts, label: "startów w lidze" },
                    { value: st.podiums, label: `na podium, w tym wygrane: ${st.wins}` },
                    { value: `${Math.round(st.finishRate!)}%`, label: "ukończonych startów" },
                    { value: st.avgLoss == null ? "–" : `${decimal(st.avgLoss)}%`, label: "średnia strata do zwycięzcy" },
                  ]}
                />
                <div className="grid gap-8 pt-4 md:grid-cols-2">
                  <div>
                    <h2 className="mb-3 text-xl">Zajmowane miejsca</h2>
                    <dl className="space-y-2">
                      {st.spread.map((x, i) => (
                        <div key={x.label} className="grid grid-cols-[7rem_1fr_2rem] items-center gap-3">
                          <dt className="text-sm text-mute">{x.label}</dt>
                          <dd className="order-3 text-right font-bold">{x.count}</dd>
                          <div className="h-4 bg-snow">
                            {x.count > 0 && (
                              <div
                                className={`grow h-full ${x.label === "Nieukończone" ? "bg-[#9fb2c8]" : "bg-brand"}`}
                                style={{ width: `${(x.count / maxSpread) * 100}%`, "--i": i * 3 } as React.CSSProperties}
                              />
                            )}
                          </div>
                        </div>
                      ))}
                    </dl>
                  </div>
                  {compare.length > 0 && (
                    <div>
                      <h2 className="mb-3 text-xl">Gigant i slalom</h2>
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
                {form.length >= 3 && (
                  <div className="pt-4">
                    <h2 className="mb-1 text-xl">Wszystkie starty</h2>
                    <FormChart points={form} />
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {ranks.length > 0 && (
          <section>
            <h2 className="mb-3 text-xl">Miejsca w rankingach</h2>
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

        <section className="results space-y-6">
          <h2 className="text-xl">Historia startów</h2>
          {seasons
            .filter((y) => starts.some((s) => s.season === y))
            .map((y) => (
              <div key={`${y}${type.id}`}>
                <h3 className="mb-2 text-lg">{seasonLabel(y)}</h3>
                <History starts={starts.filter((s) => s.season === y)} />
              </div>
            ))}
          <p className="text-sm text-mute">Statystyki obejmują edycje ligi. Starty w OFLA są tylko w historii.</p>
        </section>
      </div>
    </>
  );
}
