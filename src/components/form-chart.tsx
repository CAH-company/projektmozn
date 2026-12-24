"use client";

import { useEffect, useRef, useState } from "react";

export type Mark = "time" | "DNF" | "DSQ" | "DNS" | "none";
export interface FormPoint {
  label: string;
  mark: Mark;
  /** strata do zwycięzcy w procentach jego czasu; null, gdy nie ma czasu */
  loss: number | null;
  season: string;
  detail: string;
}

const H = 268;
const PAD = { left: 44, right: 12, top: 12 };
const FLOOR = 190;
const LANE = 218;
const MARKS: Record<Exclude<Mark, "time">, string> = {
  DNF: "nie ukończył(a)",
  DSQ: "dyskwalifikacja",
  DNS: "brak startu",
  none: "ukończone, brak czasu w wynikach",
};

const pct = (n: number) => `${n.toLocaleString("pl-PL", { maximumFractionDigits: 1 })}%`;

/** Kształt odróżnia znaczenie, kolor jest tylko dodatkiem. */
function Symbol({ mark, x, y, big }: { mark: Exclude<Mark, "time">; x: number; y: number; big?: boolean }) {
  const r = big ? 7 : 5;
  if (mark === "DNF") return <path d={`M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}`} stroke="#d8343f" strokeWidth="2.5" strokeLinecap="round" />;
  if (mark === "DSQ") return <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill="#d8343f" />;
  if (mark === "DNS") return <circle cx={x} cy={y} r={r} fill="#fff" stroke="#55667b" strokeWidth="2" />;
  return <path d={`M${x} ${y - r - 1}L${x + r + 1} ${y}L${x} ${y + r + 1}L${x - r - 1} ${y}Z`} fill="#166dd6" />;
}

/** Wszystkie starty po kolei: strata do zwycięzcy na linii, starty bez czasu w rzędzie pod nią. */
export function FormChart({ points }: { points: FormPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  // Rysunek ma szerokość ekranu, żeby opisy osi nie malały na telefonie.
  const [W, setW] = useState(640);
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);
  const timed = points.flatMap((p, i) => (p.loss == null ? [] : [{ i, loss: p.loss }]));
  const max = Math.max(5, Math.ceil(Math.max(0, ...timed.map((p) => p.loss)) / 5) * 5);
  const x = (i: number) => PAD.left + 8 + (i * (W - PAD.left - PAD.right - 16)) / Math.max(1, points.length - 1);
  const y = (v: number) => PAD.top + (v / max) * (FLOOR - PAD.top);
  const seasons = points.flatMap((p, i) => (i === 0 || p.season !== points[i - 1].season ? [{ i, text: p.season }] : []));
  const used = (Object.keys(MARKS) as (keyof typeof MARKS)[]).filter((m) => points.some((p) => p.mark === m));
  const shown = active == null ? null : points[active];

  const pick = (clientX: number, el: SVGSVGElement) => {
    const box = el.getBoundingClientRect();
    const px = ((clientX - box.left) / box.width) * W;
    setActive(points.reduce((best, _, i) => (Math.abs(x(i) - px) < Math.abs(x(best) - px) ? i : best), 0));
  };

  return (
    <figure>
      <figcaption className="mb-1 text-sm text-mute">
        W procentach czasu zwycięzcy. Im wyżej, tym bliżej pierwszego miejsca.
      </figcaption>
      <p className="min-h-10 text-sm md:min-h-6" aria-live="polite">
        {shown ? (
          <>
            <strong className="text-base">
              {shown.loss == null ? MARKS[shown.mark as keyof typeof MARKS] : shown.loss === 0 ? "zwycięstwo" : `+${pct(shown.loss)}`}
            </strong>{" "}
            {shown.label}, {shown.detail}
          </>
        ) : (
          <span className="text-mute">Wskaż punkt, aby zobaczyć zawody.</span>
        )}
      </p>
      <svg
        ref={ref}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y"
        role="img"
        aria-label={`Wykres ${points.length} startów, w tym ${timed.length} z czasem. Te same dane są w historii startów poniżej.`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        onPointerLeave={() => setActive(null)}
      >
        {[0, max / 2, max].map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="#dbe4ee" />
            <text x={PAD.left - 8} y={y(t) + 5} textAnchor="end" fontSize="14" fill="#55667b">
              {pct(t)}
            </text>
          </g>
        ))}
        {used.length > 0 && <rect x={PAD.left} y={LANE - 14} width={W - PAD.left - PAD.right} height="28" fill="#eef3f9" />}
        {seasons.map((s, n) => (
          <g key={s.i}>
            {n > 0 && (
              <line
                x1={(x(s.i) + x(s.i - 1)) / 2}
                x2={(x(s.i) + x(s.i - 1)) / 2}
                y1={PAD.top}
                y2={LANE + 14}
                stroke="#b9c8d8"
              />
            )}
            {(n === 0 || x(s.i) - x(seasons[n - 1].i) > 58) && x(s.i) < W - 50 && (
              <text x={x(s.i) - 6} y={H - 12} fontSize="14" fill="#55667b">
                {s.text}
              </text>
            )}
          </g>
        ))}
        {active != null && <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={LANE + 14} stroke="#55667b" />}
        <polyline
          className="draw"
          pathLength={1}
          points={timed.map((p) => `${x(p.i)},${y(p.loss)}`).join(" ")}
          fill="none"
          stroke="#166dd6"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {points.map((p, i) =>
          p.mark === "time" && p.loss != null ? (
            <circle key={i} cx={x(i)} cy={y(p.loss)} r={active === i ? 7 : 4} fill="#166dd6" stroke="#fff" strokeWidth="2" />
          ) : p.mark !== "time" ? (
            <Symbol key={i} mark={p.mark} x={x(i)} y={LANE} big={active === i} />
          ) : null,
        )}
      </svg>
      {used.length > 0 && (
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-mute" aria-label="Oznaczenia">
          {used.map((m) => (
            <li key={m} className="inline-flex items-center gap-2">
              <svg width="16" height="16" aria-hidden>
                <Symbol mark={m} x={8} y={8} />
              </svg>
              {MARKS[m]} ({points.filter((p) => p.mark === m).length})
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
