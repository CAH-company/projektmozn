"use client";

import Link from "next/link";
import { createContext, useContext, useState } from "react";
import { TAB } from "./tab";
import { Name, Place } from "./ui";

export interface Junior {
  letter: string;
  years: string;
}
const Chosen = createContext<[string, (l: string) => void]>(["C", () => {}]);

/** Jedna wybrana kategoria dla podium i rankingu na stronie głównej. */
export function JuniorProvider({ initial, children }: { initial: string; children: React.ReactNode }) {
  return <Chosen value={useState(initial)}>{children}</Chosen>;
}

export function JuniorPicker({ juniors }: { juniors: Junior[] }) {
  const [chosen, choose] = useContext(Chosen);
  return (
    <div role="group" aria-label="Kategoria" className="grid border-b border-line" style={{ gridTemplateColumns: `repeat(${juniors.length}, minmax(0, 1fr))` }}>
      {juniors.map((j) => (
        <button key={j.letter} type="button" aria-pressed={j.letter === chosen} onClick={() => choose(j.letter)} className={`${TAB} min-h-14`}>
          <span className="max-md:text-[0.8125rem] max-md:[font-stretch:85%]">Junior {j.letter}</span>
          <span className="text-xs font-medium">{j.years}</span>
        </button>
      ))}
    </div>
  );
}

export interface Person {
  letter: string;
  girl: boolean;
  place: number;
  athlete: string;
  slug: string;
  club: string | null;
  value: string;
}

const STEPS = [
  { place: 2, height: "h-20 md:h-24", color: "bg-[#c9d3dd]" },
  { place: 1, height: "h-28 md:h-34", color: "bg-[#f2c230]" },
  { place: 3, height: "h-16 md:h-17", color: "bg-[#d99a66]" },
];

function Podium({ title, people }: { title: string; people: Person[] }) {
  return (
    <div>
      <h3 className="text-lg">{title}</h3>
      {!people.length ? (
        <p className="py-10 text-mute">Ta grupa nie startowała.</p>
      ) : (
        <ol className="mt-4 grid grid-cols-3 items-end gap-x-1">
          {STEPS.map((s) => {
            const here = people.filter((p) => p.place === s.place);
            return (
              <li key={s.place} style={{ order: STEPS.indexOf(s) }} className="min-w-0 text-center">
                {here.map((p) => (
                  <div key={p.slug} className="mb-2 px-1 leading-tight">
                    <Link href={`/zawodnik/${p.slug}`} prefetch={false} className="block break-words hover:text-brand">
                      <span className="block font-bold">{p.athlete.slice(0, p.athlete.lastIndexOf(" "))}</span>
                      <span className="block">{p.athlete.slice(p.athlete.lastIndexOf(" ") + 1)}</span>
                    </Link>
                    <span className="mt-0.5 block text-sm text-mute">{p.club ?? "bez klubu"}</span>
                  </div>
                ))}
                <div className={`podium flex flex-col items-center bg-night text-white ${s.height}`}>
                  <span className={`h-1.5 w-full shrink-0 ${s.color}`} />
                  <span className="mt-2 text-xl leading-none font-bold md:text-2xl">
                    <span className="sr-only">Miejsce </span>
                    {here.length ? s.place : ""}
                  </span>
                  <span className="mt-1 font-semibold">{here[0]?.value}</span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export function Podiums({ people }: { people: Person[] }) {
  const [letter] = useContext(Chosen);
  const of = (girl: boolean) => people.filter((p) => p.letter === letter && p.girl === girl);
  return (
    <div className="grid gap-x-10 gap-y-8 pt-6 md:grid-cols-2" key={letter} aria-live="polite">
      <Podium title={`Junior ${letter}, dziewczęta`} people={of(true)} />
      <Podium title={`Junior ${letter}, chłopcy`} people={of(false)} />
    </div>
  );
}

export function EventLink({ id }: { id: number }) {
  const [letter] = useContext(Chosen);
  return (
    <Link href={`/zawody/${id}?kat=${letter}`} className="btn">
      Pełne wyniki, Junior {letter}
    </Link>
  );
}

function Leaders({ title, people }: { title: string; people: Person[] }) {
  return (
    <div>
      <h3 className="mb-1 text-lg">{title}</h3>
      {!people.length && <p className="py-4 text-mute">Nikt nie ma jeszcze punktów.</p>}
      <ol className="divide-y divide-line">
        {people.map((p) => (
          <li key={p.slug} className="flex items-center gap-3 py-2">
            <Place n={p.place} />
            <p className="min-w-0 flex-1 leading-snug">
              <Link href={`/zawodnik/${p.slug}`} prefetch={false} className="hover:text-brand">
                <Name>{p.athlete}</Name>
              </Link>
              <span className="block text-sm text-mute">{p.club ?? "bez klubu"}</span>
            </p>
            <span className="text-lg font-bold">{p.value}</span>
          </li>
        ))}
      </ol>
      <span className="sr-only">Wartości to punkty w generalce.</span>
    </div>
  );
}

export function Ranking({ people }: { people: Person[] }) {
  const [letter] = useContext(Chosen);
  const of = (girl: boolean) => people.filter((p) => p.letter === letter && p.girl === girl);
  return (
    <>
      <div className="grid gap-x-10 gap-y-8 pt-6 md:grid-cols-2" key={letter}>
        <Leaders title={`Junior ${letter}, dziewczęta`} people={of(true)} />
        <Leaders title={`Junior ${letter}, chłopcy`} people={of(false)} />
      </div>
      <Link href={`/ranking?kat=${letter}&plec=dz`} className="link mt-3 inline-flex min-h-11 items-center">
        Cały ranking, Junior {letter}
      </Link>
    </>
  );
}
