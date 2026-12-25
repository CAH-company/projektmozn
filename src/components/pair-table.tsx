import Link from "next/link";
import { groupLetter, LETTERS } from "@/lib/league/rules";
import { Name } from "./ui";

export interface PairCell {
  group_no: number;
  athlete: string;
  slug: string;
  club: string | null;
  /** czas albo punkty */
  value: string;
  /** dopisek pod wartością, np. przewaga */
  note?: string;
}

/** Najlepsi w kategoriach: wiersz = junior, kolumny = dziewczęta i chłopcy. */
export function PairTable({ rows, href, wide }: { rows: PairCell[]; href: (group: number) => string; wide?: boolean }) {
  const letters = LETTERS.filter((l) => rows.some((r) => groupLetter(r.group_no) === l));
  const line = `grid grid-cols-[2.25rem_1fr_1fr] gap-x-3 px-4 ${wide ? "md:gap-x-10" : ""}`;
  return (
    <div className="sheet">
      <div className={`${line} border-b border-line bg-snow py-2 text-sm font-semibold text-mute`}>
        <span className="sr-only">Kategoria</span>
        <span className="col-start-2">Dziewczęta</span>
        <span>Chłopcy</span>
      </div>
      <ul className="stagger divide-y divide-line">
        {letters.map((l, i) => {
          const girls = LETTERS.indexOf(l) * 2 + 1;
          return (
            <li key={l} style={{ "--i": i } as React.CSSProperties} className={`${line} items-start py-2.5`}>
              <Link href={href(girls)} aria-label={`Junior ${l}`} className="flex size-9 items-center justify-center rounded-md bg-night text-lg font-bold text-white hover:bg-brand">
                {l}
              </Link>
              {[girls, girls + 1].map((g) => (
                <div key={g} className="min-w-0 space-y-2">
                  {rows
                    .filter((r) => r.group_no === g)
                    .map((r) => (
                      <div key={r.slug} className={`leading-snug ${wide ? "md:flex md:items-start md:justify-between md:gap-4" : ""}`}>
                        <p className="min-w-0">
                          <Link href={`/zawodnik/${r.slug}`} prefetch={false} className="hover:text-brand">
                            <Name>{r.athlete}</Name>
                          </Link>
                          <span className="block text-sm text-mute">{r.club ?? "bez klubu"}</span>
                        </p>
                        <p className={`shrink-0 ${wide ? "md:text-right" : ""}`}>
                          <span className={`font-bold ${wide ? "md:text-lg md:leading-snug" : ""}`}>{r.value}</span>
                          {r.note && <span className={`text-sm text-mute max-md:ml-1.5 ${wide ? "md:block" : "ml-1.5"}`}>{r.note}</span>}
                        </p>
                      </div>
                    ))}
                </div>
              ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
