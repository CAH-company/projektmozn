import Link from "next/link";
import { groupLetter, LETTERS } from "@/lib/league/rules";
import { Name } from "./ui";

export interface PairCell {
  group_no: number;
  athlete: string;
  slug: string;
  detail: string;
}

/** Najlepsi w kategoriach: wiersz = junior, kolumny = dziewczęta i chłopcy. */
export function PairTable({ rows, href }: { rows: PairCell[]; href: (group: number) => string }) {
  const letters = LETTERS.filter((l) => rows.some((r) => groupLetter(r.group_no) === l));
  return (
    <div className="sheet">
      <div className="grid grid-cols-[2.75rem_1fr_1fr] gap-x-3 border-b border-line bg-snow px-4 py-2 text-sm font-semibold text-mute">
        <span className="sr-only">Kategoria</span>
        <span className="col-start-2">Dziewczęta</span>
        <span>Chłopcy</span>
      </div>
      <ul className="stagger divide-y divide-line">
        {letters.map((l, i) => {
          const girls = LETTERS.indexOf(l) * 2 + 1;
          return (
            <li key={l} style={{ "--i": i } as React.CSSProperties} className="grid grid-cols-[2.75rem_1fr_1fr] items-start gap-x-3 px-4 py-2.5">
              <Link href={href(girls)} aria-label={`Junior ${l}`} className="flex size-9 items-center justify-center rounded-md bg-night text-lg font-bold text-white hover:bg-brand">
                {l}
              </Link>
              {[girls, girls + 1].map((g) => (
                <div key={g} className="min-w-0 space-y-1">
                  {rows
                    .filter((r) => r.group_no === g)
                    .map((r) => (
                      <p key={r.slug} className="leading-snug">
                        <Link href={`/zawodnik/${r.slug}`} prefetch={false} className="hover:text-brand">
                          <Name>{r.athlete}</Name>
                        </Link>
                        <span className="block text-sm text-mute">{r.detail}</span>
                      </p>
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
