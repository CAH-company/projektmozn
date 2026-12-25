"use client";

import Link from "next/link";
import { useState } from "react";
import type { BracketSide } from "@/lib/league/types";
import { Name, Place } from "./ui";

export type Side = Omit<BracketSide, "id"> & { slug: string | null };
const OUT = { DNF: "nie ukończył(a)", DSQ: "dyskwalifikacja", DNS: "brak startu" };
const TITLES = ["1/8 finału", "Ćwierćfinał", "Półfinał", "Finał"];
const LINE = "border-[#9fb2c8]";

/** Drabinka slalomu równoległego. Wskazanie zawodnika podświetla jego drogę, domyślnie widać drogę zwycięzcy. */
export function Bracket({ rounds, label }: { rounds: (Side | null)[][]; label: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const last = rounds[3];
  const champion = [last[0], last[1]].find((s) => s?.win)?.name ?? null;
  const active = hover ?? champion;

  const side = (s: Side | null, place?: number) => (
    <div
      onPointerEnter={() => setHover(s?.name ?? null)}
      onFocus={() => setHover(s?.name ?? null)}
      className={`flex min-h-9 items-center gap-2 px-2.5 py-1 leading-tight transition-colors ${s && s.name === active ? "bg-[#dcebfd]" : ""}`}
    >
      {s ? (
        <>
          {place && <Place n={place} />}
          <span className="min-w-0 flex-1 text-[0.9375rem]">
            {s.slug ? (
              <Link href={`/zawodnik/${s.slug}`} prefetch={false} className="hover:text-brand">
                {s.win ? <Name>{s.name!}</Name> : s.name}
              </Link>
            ) : s.win ? (
              <Name>{s.name!}</Name>
            ) : (
              s.name
            )}
            {s.out && <span className="block text-xs text-mute">{OUT[s.out]}</span>}
          </span>
          {s.gap != null && <span className="shrink-0 text-sm font-semibold text-mute">+{(s.gap / 100).toFixed(2).replace(".", ",")}</span>}
        </>
      ) : (
        <span className="text-sm text-mute">bez rywala</span>
      )}
    </div>
  );
  const match = (a: Side | null, b: Side | null, places?: [number, number]) =>
    a || b ? (
      <div className="w-full divide-y divide-line rounded-md border border-[#9fb2c8] bg-white">
        {side(a, places && a ? places[a.win ? 0 : 1] : undefined)}
        {side(b, places && b ? places[b.win ? 0 : 1] : undefined)}
      </div>
    ) : (
      <p className="w-full rounded-md border border-dashed border-[#9fb2c8] px-2.5 py-3 text-center text-sm text-mute">nie rozegrano</p>
    );

  return (
    <div
      role="region"
      aria-label={`Drabinka: ${label}`}
      tabIndex={0}
      onPointerLeave={() => setHover(null)}
      className="-mx-4 snap-x scroll-px-4 overflow-x-auto px-4 pb-3 md:mx-0 md:px-0 lg:overflow-visible"
    >
      <div className="grid w-max grid-cols-[repeat(4,15.5rem)] gap-x-8 lg:w-full lg:grid-cols-4">
        {TITLES.map((title, r) => (
          <section key={title} className="flex snap-start flex-col">
            <h3 className="border-b border-[#9fb2c8] pb-2 text-base">{title}</h3>
            {r < 3 ? (
              <ol className="flex flex-1 flex-col pt-2">
                {Array.from({ length: rounds[r].length / 2 }, (_, i) => (
                  <li key={i} className="relative flex min-h-24 flex-1 items-center py-1">
                    {r > 0 && <span aria-hidden className={`absolute top-1/2 right-full w-4 border-t ${LINE}`} />}
                    {match(rounds[r][2 * i], rounds[r][2 * i + 1])}
                    {/* łącznik do pary w następnej rundzie */}
                    <span
                      aria-hidden
                      className={`absolute left-full w-4 border-r ${LINE} ${i % 2 ? "top-0 bottom-1/2 border-b" : "top-1/2 bottom-0 border-t"}`}
                    />
                  </li>
                ))}
              </ol>
            ) : (
              <div className="relative mt-2 flex flex-1 items-center">
                <span aria-hidden className={`absolute top-1/2 right-full w-4 border-t ${LINE}`} />
                {match(last[0], last[1], [1, 2])}
                <div className="absolute inset-x-0 top-[calc(50%+5.5rem)]">
                  <h3 className="mb-2 text-base">Mały finał</h3>
                  {match(last[2], last[3], [3, 4])}
                </div>
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
