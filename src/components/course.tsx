import type { Course } from "@/lib/league/types";

/** Trasy przejazdów: godzina startu, ustawiacz i liczba bramek. */
export function Courses({ courses, runs }: { courses: Course[]; runs: number }) {
  if (!courses.length) return null;
  const rows: (Course | null)[] = Array.from({ length: Math.max(runs, courses.length) }, (_, i) => courses[i] ?? null);
  return (
    <table className="w-full table-fixed text-left max-sm:text-[0.9375rem]">
      <thead className="border-b border-[#9fb2c8] text-sm text-mute">
        <tr>
          <th className="w-16 py-2 font-semibold sm:w-28">Przejazd</th>
          <th className="w-12 py-2 font-semibold sm:w-24">Start</th>
          <th className="py-2 font-semibold">Ustawiacz</th>
          <th className="w-13 py-2 text-right font-semibold sm:w-24">Bramki</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((c, i) => {
          const names = c?.setter?.split(/\s*[/,]\s*/).filter(Boolean) ?? [];
          return (
            <tr key={i} className="align-baseline">
              <td className="py-2.5">{i + 1}.</td>
              <td className="py-2.5">{c?.start ?? "–"}</td>
              <td className="py-2.5 max-sm:text-sm max-sm:[font-stretch:80%]">
                {/* nazwisko nigdy się nie łamie, przy kilku osobach najwyżej między nimi */}
                {names.length ? names.map((n, k) => (
                  <span key={n}>
                    <span className="whitespace-nowrap">{n}{k < names.length - 1 && " /"}</span>{" "}
                  </span>
                )) : "–"}
              </td>
              <td className="py-2.5 text-right">{c?.gates ?? "–"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
