import { BANDS, DISCIPLINES } from "@/lib/league/rules";
import type { Discipline } from "@/lib/league/types";

/** Wybór konkurencji dla przedziałów grup, które są w zawodach. */
export function DisciplineFields({ races }: { races: { group: number; discipline: Discipline; hint?: string }[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {BANDS.map((b) => {
        const inBand = races.filter((r) => r.group >= b.from && r.group <= b.to && r.discipline !== "PSL");
        if (!inBand.length) return null;
        return (
          <fieldset key={b.id} className="card px-4 py-3">
            <legend className="px-1 font-semibold">{b.label}</legend>
            {b.options.map((o) => (
              <label key={o} className="flex min-h-11 items-center gap-2.5">
                <input type="radio" name={`d:${b.id}`} value={o} defaultChecked={inBand[0].discipline === o} className="size-5 accent-brand" />
                {DISCIPLINES[o]}
              </label>
            ))}
            {inBand[0].hint && <p className="text-sm text-mute">{inBand[0].hint}</p>}
          </fieldset>
        );
      })}
    </div>
  );
}
