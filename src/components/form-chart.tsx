"use client";

import { useEffect, useRef, useState } from "react";

export type Mark = "place" | "DNF" | "DSQ" | "DNS";
export interface FormPoint {
  label: string;
  mark: Mark;
  place: number | null;
  season: string;
  detail: string;
}

const LANES = [
  { text: "1. miejsce", from: 1, to: 1 },
  { text: "2.–3.", from: 2, to: 3 },
  { text: "4.–10.", from: 4, to: 10 },
  { text: "11.–30.", from: 11, to: 30 },
  { text: "Poza 30", from: 31, to: 60 },
];
const LANE = 42;
const TOP = 28;
const NONE_TOP = TOP + LANES.length * LANE + 8;
const NONE_H = 34;
const H = NONE_TOP + NONE_H + 26;
const PAD = { left: 84, right: 40 };
const MARKS: Record<Exclude<Mark, "place">, string> = { DNF: "nie ukończył(a)", DSQ: "dyskwalifikacja", DNS: "brak startu" };

const laneOf = (place: number) => Math.max(0, LANES.findIndex((l) => place <= l.to || l.from === 31));

/** Środek znaku: pas wybiera przedział miejsc, a w pasie lepsze miejsce leży wyżej. */
const placeY = (place: number) => {
  const i = laneOf(place);
  const { from, to } = LANES[i];
  const part = from === to ? 0.5 : Math.min(1, (place - from) / (to - from));
  return TOP + i * LANE + 12 + part * (LANE - 24);
};
const NONE_Y = NONE_TOP + NONE_H / 2;

/** Kształt odróżnia znaczenie, kolor jest tylko dodatkiem. */
function Symbol({ mark, x, y, big }: { mark: Exclude<Mark, "place">; x: number; y: number; big?: boolean }) {
  const r = big ? 6 : 4;
  if (mark === "DNF") return <path d={`M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}`} stroke="#55667b" strokeWidth="2.5" strokeLinecap="round" />;
  if (mark === "DSQ") return <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill="#55667b" />;
  return <circle cx={x} cy={y} r={r} fill="#fff" stroke="#55667b" strokeWidth="2" />;
}

/** Miejsca w kolejnych startach. Wygrana jest zawsze na samej górze, start bez wyniku zawsze na samym dole. */
export function FormChart({ points }: { points: FormPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  // Rysunek ma szerokość ekranu, żeby opisy osi nie malały na telefonie.
  const [W, setW] = useState(640);
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);

  const right = W - PAD.right;
  const step = (right - PAD.left) / points.length;
  const x = (i: number) => PAD.left + step * (i + 0.5);
  const y = (p: FormPoint) => (p.place ? placeY(p.place) : NONE_Y);
  const numbers = step >= 23;
  const seasons = points.flatMap((p, i) => (i === 0 || p.season !== points[i - 1].season ? [{ i, text: p.season }] : []));
  const used = (Object.keys(MARKS) as (keyof typeof MARKS)[]).filter((m) => points.some((p) => p.mark === m));
  const missing = points.filter((p) => !p.place).length;
  const shown = active == null ? null : points[active];

  const pick = (clientX: number, el: SVGSVGElement) => {
    const px = ((clientX - el.getBoundingClientRect().left) / el.getBoundingClientRect().width) * W;
    setActive(Math.min(points.length - 1, Math.max(0, Math.floor((px - PAD.left) / step))));
  };
  const onKey = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    setActive((a) => Math.min(points.length - 1, Math.max(0, a == null ? points.length - 1 : a + d)));
  };

  return (
    <figure>
      <p className="min-h-12 text-sm md:min-h-7" aria-live="polite">
        {shown ? (
          <>
            <strong className="text-base">{shown.place ? `${shown.place}. miejsce` : MARKS[shown.mark as keyof typeof MARKS]}</strong> {shown.label}, {shown.detail}
          </>
        ) : (
          <span className="text-mute">Od najstarszego startu do najnowszego. Wskaż znak, aby zobaczyć zawody.</span>
        )}
      </p>
      <svg
        ref={ref}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y"
        role="group"
        tabIndex={0}
        aria-label={`Miejsca w ${points.length} startach, strzałki przechodzą między startami. Te same dane są w historii startów.`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
      >
        <text x={W} y={16} textAnchor="end" fontSize="13" fill="#55667b">
          Ile razy
        </text>
        {LANES.map((l, i) => {
          const n = points.filter((p) => p.place && laneOf(p.place) === i).length;
          const mid = TOP + i * LANE + LANE / 2 + 5;
          return (
            <g key={l.text}>
              <line x1={0} x2={W} y1={TOP + i * LANE} y2={TOP + i * LANE} stroke="#dbe4ee" />
              <text x={0} y={mid} fontSize="14" fontWeight={i ? 450 : 700} fill={i ? "#55667b" : "#0f1f33"}>
                {l.text}
              </text>
              <text x={W} y={mid} textAnchor="end" fontSize="16" fontWeight="700" fill={n ? "#0f1f33" : "#8494a7"}>
                {n}
              </text>
            </g>
          );
        })}
        <rect x={0} y={NONE_TOP} width={W} height={NONE_H} fill="#eef3f9" />
        <text x={0} y={NONE_Y + 5} fontSize="14" fill="#55667b">
          Bez wyniku
        </text>
        <text x={W} y={NONE_Y + 5} textAnchor="end" fontSize="16" fontWeight="700" fill="#55667b">
          {missing}
        </text>
        {seasons.map((s, n) => (
          <g key={s.i}>
            {n > 0 && <line x1={x(s.i) - step / 2} x2={x(s.i) - step / 2} y1={TOP} y2={H - 6} stroke="#b9c8d8" />}
            {((seasons[n + 1]?.i ?? points.length) - s.i) * step > 52 && (
              <text x={x(s.i) - step / 2 + 5} y={H - 8} fontSize="13" fill="#55667b">
                {s.text}
              </text>
            )}
          </g>
        ))}
        {active != null && <rect x={x(active) - step / 2} y={TOP} width={step} height={NONE_TOP + NONE_H - TOP} fill="#166dd6" opacity="0.1" />}
        {/* linia łączy tylko sąsiednie starty z wynikiem, więc nigdy nie przeskakuje nad brakiem */}
        {points.map((p, i) =>
          i > 0 && p.place && points[i - 1].place ? (
            <line key={i} x1={x(i - 1)} y1={y(points[i - 1])} x2={x(i)} y2={y(p)} stroke="#a9c6ea" strokeWidth="2" />
          ) : null,
        )}
        {points.map((p, i) =>
          p.place ? (
            <g key={i}>
              <circle cx={x(i)} cy={y(p)} r={numbers ? 11 : active === i ? 6 : 4} fill={p.place === 1 ? "#f2c230" : "#166dd6"} stroke="#fff" strokeWidth={numbers ? 2 : 1} />
              {numbers && (
                <text x={x(i)} y={y(p) + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill={p.place === 1 ? "#3d2c00" : "#fff"}>
                  {p.place}
                </text>
              )}
            </g>
          ) : (
            <Symbol key={i} mark={p.mark as keyof typeof MARKS} x={x(i)} y={NONE_Y} big={active === i} />
          ),
        )}
      </svg>
      {used.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm text-mute" aria-label="Starty bez wyniku">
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
