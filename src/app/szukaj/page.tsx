import { CaretRightIcon, PersonSimpleSkiIcon, ShieldChevronIcon } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Name, SearchForm } from "@/components/ui";
import { seasonLabel } from "@/lib/format";
import type { SearchParams } from "@/lib/params";
import { search } from "@/lib/server/queries";

export const metadata: Metadata = { title: "Szukaj" };

const ROW = "group flex min-h-14 items-center gap-3 px-4 py-2 transition-colors hover:bg-snow";
const Caret = () => <CaretRightIcon size={18} weight="bold" className="text-mute transition-transform group-hover:translate-x-1 group-hover:text-brand" aria-hidden />;

export default async function Search({ searchParams }: { searchParams: SearchParams }) {
  const { q } = await searchParams;
  const text = typeof q === "string" ? q.slice(0, 80) : "";
  const { athletes, clubs } = await search(text);
  return (
    <>
      <div className="bg-night text-white">
        <div className="wrap py-6 md:py-10">
          <h1 className="mb-4 text-[1.75rem] md:text-4xl">Szukaj</h1>
          <div className="max-w-xl">
            <SearchForm value={text} autoFocus={!text} />
          </div>
        </div>
      </div>
      <div className="wrap space-y-8 pt-6">
        {!text && <p className="text-mute">Wystarczy fragment nazwiska albo nazwy klubu, polskie znaki nie są potrzebne.</p>}
        {text && !athletes.length && !clubs.length && (
          <Empty>Nic nie pasuje do „{text}”. Spróbuj wpisać samo nazwisko albo krótszy fragment.</Empty>
        )}
        {clubs.length > 0 && (
          <section>
            <h2 className="mb-2 text-xl">Kluby</h2>
            <ul className="sheet stagger divide-y divide-line">
              {clubs.map((c, i) => (
                <li key={c.slug} style={{ "--i": i } as React.CSSProperties}>
                  <Link href={`/klub/${c.slug}`} prefetch={false} className={ROW}>
                    <ShieldChevronIcon size={26} className="text-brand" aria-hidden />
                    <span className="flex-1 font-bold">{c.name}</span>
                    <Caret />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {athletes.length > 0 && (
          <section>
            <h2 className="mb-2 text-xl">Zawodnicy</h2>
            <ul className="sheet stagger divide-y divide-line">
              {athletes.map((a, i) => (
                <li key={a.slug} style={{ "--i": i } as React.CSSProperties}>
                  <Link href={`/zawodnik/${a.slug}`} prefetch={false} className={ROW}>
                    <PersonSimpleSkiIcon size={26} className="text-brand" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <Name>{a.name}</Name>
                      <span className="block text-sm text-mute">
                        {a.birth_year}, {a.club ?? "bez klubu"}, ostatnio {seasonLabel(a.last_season)}
                      </span>
                    </span>
                    <Caret />
                  </Link>
                </li>
              ))}
            </ul>
            {athletes.length === 40 && <p className="mt-2 text-sm text-mute">Pokazano pierwszych 40. Doprecyzuj nazwisko.</p>}
          </section>
        )}
      </div>
    </>
  );
}
