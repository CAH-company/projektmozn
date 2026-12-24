import type { Metadata } from "next";
import Link from "next/link";
import { Empty, SearchForm } from "@/components/ui";
import { seasonLabel } from "@/lib/format";
import type { SearchParams } from "@/lib/params";
import { search } from "@/lib/server/queries";

export const metadata: Metadata = { title: "Szukaj" };

export default async function Search({ searchParams }: { searchParams: SearchParams }) {
  const { q } = await searchParams;
  const text = typeof q === "string" ? q.slice(0, 80) : "";
  const { athletes, clubs } = await search(text);
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Szukaj zawodnika lub klubu</h1>
      <div className="max-w-xl">
        <SearchForm value={text} autoFocus={!text} />
      </div>
      {!text && <p className="text-mute">Wystarczy fragment nazwiska, polskie znaki nie są potrzebne.</p>}
      {text && !athletes.length && !clubs.length && (
        <Empty>Nic nie pasuje do „{text}”. Spróbuj wpisać samo nazwisko albo krótszy fragment.</Empty>
      )}
      {clubs.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl font-bold">Kluby</h2>
          <ul className="card divide-y divide-line">
            {clubs.map((c) => (
              <li key={c.slug}>
                <Link href={`/klub/${c.slug}`} className="block px-4 py-3 font-semibold hover:bg-snow hover:text-brand">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {athletes.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl font-bold">Zawodnicy</h2>
          <ul className="card divide-y divide-line">
            {athletes.map((a) => (
              <li key={a.slug}>
                <Link href={`/zawodnik/${a.slug}`} className="block px-4 py-2.5 hover:bg-snow">
                  <span className="font-semibold">{a.name}</span>
                  <span className="block text-sm text-mute">
                    {a.birth_year}, {a.club ?? "bez klubu"}, ostatnio {seasonLabel(a.last_season)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {athletes.length === 40 && <p className="mt-2 text-sm text-mute">Pokazano pierwszych 40. Doprecyzuj nazwisko.</p>}
        </section>
      )}
    </div>
  );
}
