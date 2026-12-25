import { isSlalom } from "@/lib/league/rules";
import type { Course, Discipline } from "@/lib/league/types";
import { plural } from "@/lib/format";

/** Trasa z prawdziwą liczbą bramek: gigant ma płachty, slalom pojedyncze tyczki. */
export function Track({ gates, slalom, dark, className }: { gates: number; slalom: boolean; dark?: boolean; className?: string }) {
  const W = 600;
  const step = (W - 8) / gates;
  const x = (i: number) => 4 + step * (i + 0.5);
  const top = slalom ? 17 : 11;
  const low = slalom ? 35 : 41;
  const y = (i: number) => (i % 2 ? low : top);
  const path = Array.from({ length: gates }, (_, i) => (i ? `C${x(i) - step / 2} ${y(i - 1)} ${x(i) - step / 2} ${y(i)} ${x(i)} ${y(i)}` : `M0 ${low}Q${x(0) / 2} ${top} ${x(0)} ${top}`)).join("");
  const colors = dark ? ["#ff5a64", "#6db1ff"] : ["#d8343f", "#166dd6"];
  const w = Math.min(7, step * 0.28);
  return (
    <svg viewBox={`0 0 ${W} 52`} className={className} role="img" aria-label={plural(gates, "bramka", "bramki", "bramek")}>
      <path pathLength={1} className="draw" d={path} fill="none" stroke={dark ? "#fff" : "#b3c4d6"} strokeWidth="2.5" strokeLinecap="round" />
      {Array.from({ length: gates }, (_, i) => {
        const cy = i % 2 ? low - 8 : top + 8;
        const c = colors[i % 2];
        return slalom ? (
          <path key={i} d={`M${x(i)} ${cy - 8}v16`} stroke={c} strokeWidth="3" strokeLinecap="round" />
        ) : (
          <g key={i}>
            <path d={`M${x(i) - w} ${cy + 10}v-19M${x(i) + w} ${cy + 10}v-19`} stroke={c} strokeWidth="2" strokeLinecap="round" />
            <path d={`M${x(i) - w} ${cy - 8}h${2 * w}v9h${-2 * w}z`} fill={c} />
          </g>
        );
      })}
    </svg>
  );
}

const people = (s: string) => s.split(/\s*[/,]\s*/).filter(Boolean);

/** W slalomie dwa nazwiska to dwie trasy obok siebie, w pozostałych konkurencjach wspólna praca przy jednej. */
function Setters({ setter, slalom }: { setter: string | null; slalom: boolean }) {
  const names = setter ? people(setter) : [];
  if (!names.length) return <p className="text-mute">Ustawiacza nie podano</p>;
  if (slalom && names.length === 2) {
    return (
      <>
        {names.map((n, i) => (
          <p key={n}>
            <span className="text-mute">Trasa {i + 1}:</span> <span className="font-semibold">{n}</span>
          </p>
        ))}
      </>
    );
  }
  return (
    <p>
      <span className="text-mute">{names.length > 1 ? "Ustawiali:" : "Trasę ustawia:"}</span> <span className="font-semibold">{names.join(", ")}</span>
    </p>
  );
}

/** Przejazdy: godzina startu, liczba bramek i ustawiacz każdej trasy. */
export function Courses({ courses, discipline, runs }: { courses: Course[]; discipline: Discipline; runs: number }) {
  if (!courses.length) return null;
  const slalom = isSlalom(discipline);
  const [a, b] = courses.map((c) => (c.setter ? people(c.setter) : []));
  const swapped = slalom && a?.length === 2 && b?.length === 2 && a[0] === b[1] && a[1] === b[0];
  const two = Math.max(runs, courses.length) > 1;
  return (
    <div className={two ? "grid gap-x-10 gap-y-6 md:grid-cols-2" : ""}>
      {courses.map((c, i) => (
        // Jedna trasa: na komputerze opis po lewej, rysunek na resztę szerokości.
        <div key={i} className={two ? "" : "md:grid md:grid-cols-[17rem_minmax(0,1fr)] md:items-center md:gap-x-10"}>
          <div className="flex items-baseline justify-between gap-4">
            <p className="font-bold">{two ? `${i + 1}. przejazd` : "Jeden przejazd"}</p>
            {c.start && (
              <p className="text-mute">
                start <strong className="text-lg text-ink">{c.start}</strong>
              </p>
            )}
          </div>
          {c.gates && <Track gates={c.gates} slalom={slalom} className={`my-1.5 w-full ${two ? "" : "md:col-start-2 md:row-span-2 md:row-start-1 md:my-0"}`} />}
          <div className="flex items-start justify-between gap-4 text-sm">
            <div>
              <Setters setter={c.setter} slalom={slalom} />
              {i === 1 && swapped && <p className="text-mute">Zamiana tras po 1. przejeździe</p>}
            </div>
            {c.gates && (
              <p className="shrink-0 text-mute">
                <strong className="text-3xl leading-none text-ink">{c.gates}</strong> {plural(c.gates, "bramka", "bramki", "bramek").split(" ").at(-1)}
              </p>
            )}
          </div>
        </div>
      ))}
      {two && courses.length === 1 && (
        <div>
          <p className="font-bold">2. przejazd</p>
          <p className="mt-1 text-sm text-mute">W wynikach organizatora nie ma opisu tej trasy.</p>
        </div>
      )}
    </div>
  );
}
