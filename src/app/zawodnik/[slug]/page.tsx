import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormChart } from "@/components/form-chart";
import { ClubLink, Place, Stat } from "@/components/ui";
import { eventName, gap, plural, seasonLabel, shortDate, time } from "@/lib/format";
import { DISCIPLINES, groupAge } from "@/lib/league/rules";
import { getAthlete, getAthleteStandings, getAthleteStarts } from "@/lib/server/queries";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = (await getAthlete((await params).slug)) ?? notFound();
  return { title: a.name };
}

const STATUS = { OK: "", DNF: "nie ukończył(a)", DSQ: "dyskwalifikacja", DNS: "brak startu" };

export default async function AthletePage({ params }: Props) {
  const athlete = (await getAthlete((await params).slug)) ?? notFound();
  const [all, standings] = await Promise.all([getAthleteStarts(athlete.id), getAthleteStandings(athlete.id)]);
  const starts = all.filter((s) => s.status !== "DNS");
  const league = starts.filter((s) => s.kind === "liga");
  const finished = league.filter((s) => s.place);
  const latest = all.find((s) => s.club);
  const podiums = finished.filter((s) => s.place! <= 3).length;
  const form = starts
    .filter((s) => s.total && s.best)
    .reverse()
    .map((s) => ({
      label: `${eventName(s)} ${seasonLabel(s.season)}`,
      season: seasonLabel(s.season),
      loss: ((s.total! - s.best!) / s.best!) * 100,
      detail: `${DISCIPLINES[s.discipline].toLowerCase()}, ${s.place}. miejsce`,
    }));
  const seasons = [...new Set(all.map((s) => s.season))];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-4xl font-bold">{athlete.name}</h1>
        <p className="text-mute">
          Rocznik {athlete.birth_year}, {latest ? <ClubLink name={latest.club} slug={latest.club_slug} /> : "bez klubu"}
        </p>
      </header>

      <section aria-label="Statystyki ligi" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat value={league.length} label="startów w lidze" />
        <Stat value={finished.filter((s) => s.place === 1).length} label="zwycięstw" />
        <Stat value={podiums} label="miejsc na podium" />
        <Stat value={league.length ? `${Math.round((finished.length / league.length) * 100)}%` : "–"} label="ukończonych startów" />
      </section>

      {standings.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl font-bold">Miejsca w rankingach</h2>
          <ul className="card divide-y divide-line">
            {standings.map((s) => (
              <li key={`${s.season}-${s.category}-${s.group_no}`} className="flex items-center gap-3 px-3 py-2">
                <Place n={s.place} />
                <Link href={`/ranking?sezon=${s.season}&typ=${s.category}&gr=${s.group_no}`} className="min-w-0 flex-1 hover:text-brand">
                  <span className="font-semibold">
                    {seasonLabel(s.season)} {s.category === "sl" ? "slalom" : "generalka"}
                  </span>
                  <span className="block text-sm text-mute">
                    {groupAge(s.group_no)}, {plural(s.size, "sklasyfikowany", "sklasyfikowanych", "sklasyfikowanych")}
                  </span>
                </Link>
                <span className="num text-xl font-bold">{s.total}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {form.length >= 3 && (
        <section>
          <h2 className="mb-3 text-2xl font-bold">Forma</h2>
          <FormChart points={form} />
        </section>
      )}

      <section>
        <h2 className="mb-3 text-2xl font-bold">Historia startów</h2>
        <div className="space-y-6">
          {seasons.map((season) => (
            <div key={season}>
              <h3 className="mb-2 text-lg font-bold">{seasonLabel(season)}</h3>
              <ul className="card divide-y divide-line">
                {all
                  .filter((s) => s.season === season)
                  .map((s) => (
                    <li key={s.event_id} className={`grid grid-cols-[2rem_1fr_auto] items-center gap-x-3 px-3 py-2 ${s.place ? "" : "text-mute"}`}>
                      <Place n={s.place} />
                      <div className="min-w-0">
                        <Link href={`/zawody/${s.event_id}?gr=${s.group_no}`} className="font-semibold hover:text-brand">
                          {eventName(s)}, {s.venue}
                        </Link>
                        <p className="text-sm text-mute">
                          {shortDate(s.date)}, {DISCIPLINES[s.discipline].toLowerCase()}, {groupAge(s.group_no)}
                          {s.club !== latest?.club && s.club ? `, ${s.club}` : ""}
                        </p>
                      </div>
                      <div className="text-right">
                        {s.place ? (
                          <>
                            {s.total != null && (
                              <p className="num text-lg leading-tight font-bold">
                                {time(s.total)} <span className="text-sm font-semibold text-mute">{gap(s.total, s.best)}</span>
                              </p>
                            )}
                            <p className="text-sm text-mute">
                              {s.kind === "liga" ? plural(s.points, "punkt", "punkty", "punktów") : `na ${s.starters} startujących`}
                            </p>
                          </>
                        ) : (
                          <p className="text-sm">{STATUS[s.status]}</p>
                        )}
                      </div>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
