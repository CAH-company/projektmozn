import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty, Pills, Place, Stat } from "@/components/ui";
import { number, seasonLabel } from "@/lib/format";
import { groupAge, isGirls } from "@/lib/league/rules";
import { pickNumber, type SearchParams } from "@/lib/params";
import { getClub, getClubHistory, getClubMedals, getClubMembers } from "@/lib/server/queries";

type Props = { params: Promise<{ slug: string }>; searchParams: SearchParams };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = (await getClub((await params).slug)) ?? notFound();
  return { title: c.name };
}

export default async function ClubPage({ params, searchParams }: Props) {
  const club = (await getClub((await params).slug)) ?? notFound();
  const history = await getClubHistory(club.id);
  if (!history.length) {
    return (
      <div className="space-y-4">
        <h1 className="text-4xl font-bold">{club.name}</h1>
        <Empty>Zawodnicy tego klubu nie zdobyli jeszcze punktów w lidze.</Empty>
      </div>
    );
  }
  const season = pickNumber((await searchParams).sezon, history.map((h) => h.season), history[0].season);
  const now = history.find((h) => h.season === season)!;
  const [members, medals] = await Promise.all([getClubMembers(club.id, season), getClubMedals(club.id, season)]);

  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold">{club.name}</h1>
      <Pills
        label="Sezon"
        items={history.map((h) => ({ href: `/klub/${club.slug}?sezon=${h.season}`, text: seasonLabel(h.season), active: h.season === season }))}
      />
      <section aria-label={`Sezon ${seasonLabel(season)}`} className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat value={`${now.place}.`} label="miejsce w rankingu klubów" />
        <Stat value={number(now.total)} label="punktów" />
        <Stat value={medals.starters} label="startujących zawodników" />
        <Stat value={`${medals.first} / ${medals.second} / ${medals.third}`} label="miejsca 1 / 2 / 3 w zawodach" />
      </section>

      <section>
        <h2 className="mb-3 text-2xl font-bold">Punktujący {seasonLabel(season)}</h2>
        <ul className="card divide-y divide-line">
          {members.map((m) => (
            <li key={`${m.slug}-${m.group_no}`} className="grid grid-cols-[1fr_auto] items-center gap-3 px-3 py-2">
              <div className="min-w-0">
                <Link href={`/zawodnik/${m.slug}`} className="font-semibold hover:text-brand">
                  {m.athlete}
                </Link>
                <p className="text-sm text-mute">
                  {m.place}. miejsce, {groupAge(m.group_no)} {isGirls(m.group_no) ? "dziewczęta" : "chłopcy"}
                </p>
              </div>
              <span className="num text-xl font-bold">{m.total}</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-2xl font-bold">Klub sezon po sezonie</h2>
        <ul className="card divide-y divide-line">
          {history.map((h) => (
            <li key={h.season} className="flex items-center gap-3 px-3 py-2">
              <Place n={h.place} />
              <span className="flex-1 font-semibold">{seasonLabel(h.season)}</span>
              <span className="num text-xl font-bold">{number(h.total)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
