"use client";

import { useState } from "react";
import { DISCIPLINES, disciplineFor, groupLetter, groupRanges, variantOf, type Variant } from "@/lib/league/rules";
import type { Discipline } from "@/lib/league/types";

export interface FileGroups {
  /** nazwa pliku albo opis trasy */
  title: string;
  hint?: string;
  races: { group: number; discipline: Discipline }[];
}

const NAMES: Record<Variant, string> = { gs: "Gigant", sl: "Slalom" };

/** Konkurencja dla całego pliku, z możliwością zmiany w pojedynczej kategorii. Grupy w plikach mogą być dowolne. */
export function DisciplineFields({ files }: { files: FileGroups[] }) {
  const races = files.flatMap((f) => f.races);
  const [chosen, setChosen] = useState<Record<number, Variant>>(() => Object.fromEntries(races.map((r) => [r.group, variantOf(r.discipline)])));
  const set = (groups: number[], v: Variant) => setChosen((c) => ({ ...c, ...Object.fromEntries(groups.map((g) => [g, v])) }));
  return (
    <div className="space-y-4">
      {files.map((f) => {
        const own = f.races.filter((r) => r.discipline !== "PSL").map((r) => r.group);
        const psl = f.races.filter((r) => r.discipline === "PSL").map((r) => r.group);
        const letters = [...new Set(own.map(groupLetter))];
        return (
          <fieldset key={`${f.title}${f.races[0]?.group}`} className="card min-w-0 px-4 pb-3">
            <legend className="px-1 font-semibold">Grupy {groupRanges(f.races.map((r) => r.group))}</legend>
            <p className="text-sm break-words text-mute">
              {f.title}
              {f.hint && `. ${f.hint}`}
            </p>
            {psl.length > 0 && <p className="mt-2">Grupy {groupRanges(psl)}: slalom równoległy.</p>}
            {own.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Konkurencja całego pliku">
                {(["gs", "sl"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={own.every((g) => chosen[g] === v)}
                    onClick={() => set(own, v)}
                    className="min-h-11 cursor-pointer rounded-md border border-[#9fb2c8] px-4 font-semibold hover:border-brand aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-white"
                  >
                    {NAMES[v]}
                  </button>
                ))}
              </div>
            )}
            {letters.length > 0 && (
              <details className="mt-2">
                <summary className="min-h-11 cursor-pointer content-center text-brand">Ustaw osobno dla kategorii</summary>
                <div className="grid gap-3 pb-2 sm:grid-cols-3">
                  {letters.map((l) => {
                    const groups = own.filter((g) => groupLetter(g) === l);
                    return (
                      <label key={l}>
                        <span className="mb-1 block font-medium">Junior {l}</span>
                        <select className="field" value={chosen[groups[0]]} onChange={(e) => set(groups, e.target.value as Variant)}>
                          {(["gs", "sl"] as const).map((v) => (
                            <option key={v} value={v}>
                              {DISCIPLINES[disciplineFor(groups[0], v)]}
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  })}
                </div>
              </details>
            )}
            {own.map((g) => (
              <input key={g} type="hidden" name={`d:${g}`} value={chosen[g]} />
            ))}
          </fieldset>
        );
      })}
    </div>
  );
}
