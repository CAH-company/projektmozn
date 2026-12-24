"use client";

import { useEffect, useRef, useState } from "react";

export interface FormPoint {
  label: string;
  /** strata do zwycięzcy w procentach jego czasu */
  loss: number;
  season: string;
  detail: string;
}

const H = 220;
const PAD = { left: 44, right: 12, top: 12, bottom: 28 };

const pct = (n: number) => `${n.toLocaleString("pl-PL", { maximumFractionDigits: 1 })}%`;

/** Strata do zwycięzcy w kolejnych startach. Czasy z różnych tras są nieporównywalne, procent już tak. */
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
  const max = Math.max(5, Math.ceil(Math.max(...points.map((p) => p.loss)) / 5) * 5);
  const x = (i: number) => PAD.left + (i * (W - PAD.left - PAD.right)) / Math.max(1, points.length - 1);
  const y = (v: number) => PAD.top + (v / max) * (H - PAD.top - PAD.bottom);
  const ticks = [0, max / 2, max];
  const seasons = points.flatMap((p, i) => (i === 0 || p.season !== points[i - 1].season ? [{ i, text: p.season }] : []));
  const shown = active == null ? null : points[active];

  const pick = (clientX: number, el: SVGSVGElement) => {
    const box = el.getBoundingClientRect();
    const px = ((clientX - box.left) / box.width) * W;
    setActive(points.reduce((best, _, i) => (Math.abs(x(i) - px) < Math.abs(x(best) - px) ? i : best), 0));
  };

  return (
    <figure className="card p-4">
      <figcaption className="mb-1 text-sm text-mute">
        Strata do zwycięzcy w procentach jego czasu. Im wyżej, tym bliżej pierwszego miejsca.
      </figcaption>
      <p className="min-h-6 text-sm" aria-live="polite">
        {shown ? (
          <>
            <strong className="num text-base">{shown.loss === 0 ? "zwycięstwo" : `+${pct(shown.loss)}`}</strong> {shown.label}, {shown.detail}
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
        aria-label={`Wykres straty do zwycięzcy, ${points.length} startów. Te same dane są w tabeli startów poniżej.`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        onPointerLeave={() => setActive(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="#d9e4f1" />
            <text x={PAD.left - 8} y={y(t) + 5} textAnchor="end" fontSize="14" fill="#56677d">
              {pct(t)}
            </text>
          </g>
        ))}
        {seasons.map((s, n) => (
          <g key={s.i}>
            {n > 0 && <line x1={x(s.i)} x2={x(s.i)} y1={PAD.top} y2={H - PAD.bottom} stroke="#d9e4f1" />}
            {(n === 0 || x(s.i) - x(seasons[n - 1].i) > 55) && x(s.i) < W - 40 && (
              <text x={x(s.i)} y={H - 8} fontSize="14" fill="#56677d">
                {s.text}
              </text>
            )}
          </g>
        ))}
        {active != null && <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={H - PAD.bottom} stroke="#56677d" />}
        <polyline
          points={points.map((p, i) => `${x(i)},${y(p.loss)}`).join(" ")}
          fill="none"
          stroke="#166dd6"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.loss)} r={active === i ? 7 : 4} fill="#166dd6" stroke="#fff" strokeWidth="2" />
        ))}
      </svg>
    </figure>
  );
}
