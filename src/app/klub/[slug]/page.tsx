import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SeasonSelect, Segments } from "@/components/filters";
import { Empty, Figures, Name, PageHead, Place } from "@/components/ui";
import { GENDERS, genderOf, pickGender } from "@/lib/filters";
import { number, seasonLabel } from "@/lib/format";
import { groupLetter, junior } from "@/lib/league/rules";
import { pickNumber, type SearchParams } from "@/lib/params";
import { getClub, getClubHistory, getClubMedals, getClubMembers } from "@/lib/server/queries";

type Props = { params: Promise<{ slug: string }>; searchParams: SearchParams };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = (await getClub((await params).slug)) ?? notFound();
  return { title: c.name };
}

export default async function ClubPage({ params, searchParams }: Props) {
  const club = (await getClub((await params).slug)) ?? notFound();
  const p = await searchParams;
  const history = await getClubHistory(club.id);
  if (!history.length) {
    return (
      <>
        <PageHead title={club.name} />
        <div className="wrap pt-4">
          <Empty>Zawodnicy tego klubu nie zdobyli jeszcze punktów w lidze.</Empty>
        </div>
      </>
    );
  }
  const season = pickNumber(p.sezon, history.map((h) => h.season), history[0].season);
  const plec = pickGender(p.plec, "w");
  const now = history.find((h) => h.season === season)!;
  const [all, medals] = await Promise.all([getClubMembers(club.id, season), getClubMedals(club.id, season)]);
  const members = all.filter((m) => plec === "w" || genderOf(m.group_no) === plec);
  const url = (o: object) => `/klub/${club.slug}?${new URLSearchParams({ sezon: String(season), plec, ...o })}`;
  const max = Math.max(...history.map((h) => h.total));

  return (
    <>
      <PageHead
        title={club.name}
        aside={
          <SeasonSelect
            options={history.map((h) => ({ text: `Sezon ${seasonLabel(h.season)}`, href: url({ sezon: h.season }), active: h.season === season }))}
          />
        }
      />
      <div className="wrap space-y-10 pt-4">
        <div className="results" key={season}>
          <Figures
            items={[
              { value: `${now.place}.`, label: "miejsce klubu" },
              { value: number(now.total), label: "punktów" },
              { value: medals.starters, label: "startujących" },
              { value: medals.first, label: "zwycięstw" },
              { value: medals.second, label: "drugich miejsc" },
              { value: medals.third, label: "trzecich miejsc" },
            ]}
          />
        </div>

        <section className="space-y-3">
          <h2 className="text-xl">Zawodnicy z punktami</h2>
          <div className="md:max-w-md">
            <Segments label="Płeć" options={GENDERS.map((g) => ({ text: g.text, href: url({ plec: g.id }), active: g.id === plec }))} />
          </div>
          <div className="results">
            {!members.length ? (
              <Empty>Nikt z tej grupy nie ma punktów w tym sezonie.</Empty>
            ) : (
              <ul key={`${season}${plec}`} className="sheet stagger divide-y divide-line">
                {members.map((m, i) => (
                  <li key={`${m.slug}-${m.group_no}`} style={{ "--i": i } as React.CSSProperties} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-snow">
                    <div className="min-w-0">
                      <Link href={`/zawodnik/${m.slug}`} prefetch={false} className="hover:text-brand">
                        <Name>{m.athlete}</Name>
                      </Link>
                      <p className="text-sm text-mute">
                        {m.birth_year},{" "}
                        <Link
                          href={`/ranking?sezon=${season}&kat=${groupLetter(m.group_no)}&plec=${genderOf(m.group_no)}`}
                          prefetch={false}
                          className="underline-offset-2 hover:text-brand hover:underline"
                        >
                          {junior(m.group_no)}, {m.place}. miejsce
                        </Link>
                      </p>
                    </div>
                    <span className="text-xl font-bold">{m.total}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-xl">Sezon po sezonie</h2>
          <ul className="sheet stagger divide-y divide-line">
            {history.map((h, i) => (
              <li key={h.season} style={{ "--i": i } as React.CSSProperties} className="grid grid-cols-[2rem_4.5rem_minmax(0,1fr)_4rem] items-center gap-3 px-4 py-2.5">
                <Place n={h.place} />
                <span className="font-bold">{seasonLabel(h.season)}</span>
                <div className="grow h-3 bg-brand" style={{ width: `${Math.max(1, (h.total / max) * 100)}%`, "--i": i } as React.CSSProperties} />
                <span className="text-right text-lg font-bold">{number(h.total)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
