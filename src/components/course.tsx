/** Trasa giganta: ślad narciarza rysuje się między czerwonymi i niebieskimi bramkami. */
const GATES = [
  { x: 92, y: 40 },
  { x: 208, y: 92 },
  { x: 96, y: 146 },
  { x: 222, y: 200 },
  { x: 104, y: 256 },
  { x: 226, y: 312 },
];

export function Course({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 340" className={className} aria-hidden>
      <path
        pathLength={1}
        className="draw"
        d="M150 -10 C120 10 62 18 70 48 C78 80 232 60 232 100 C232 134 72 112 72 152 C72 190 246 168 246 206 C246 244 80 222 80 262 C80 298 250 280 250 318 C250 334 230 344 214 352"
        fill="none"
        stroke="#fff"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {GATES.map((g, i) => (
        <g key={i} className="pop" style={{ "--i": i } as React.CSSProperties}>
          <path d={`M${g.x} ${g.y + 16}V${g.y - 16}M${g.x + 26} ${g.y + 16}V${g.y - 16}`} stroke={i % 2 ? "#6db1ff" : "#ff5a64"} strokeWidth="3" strokeLinecap="round" />
          <path d={`M${g.x} ${g.y - 14}h26v14h-26z`} fill={i % 2 ? "#6db1ff" : "#ff5a64"} />
        </g>
      ))}
    </svg>
  );
}

/** Trasa zawodów: slalom ma gęste bramki, gigant szeroko rozstawione. */
export function EventTrack({ slalom, className }: { slalom: boolean; className?: string }) {
  const n = slalom ? 11 : 5;
  const step = 380 / n;
  const xs = Array.from({ length: n }, (_, i) => 10 + step * (i + 0.5));
  const top = slalom ? 22 : 10;
  const low = slalom ? 54 : 66;
  const h = step / 2;
  const path = xs.map((x, i) => `C${x - h} ${i % 2 ? top : low} ${x - h} ${i % 2 ? low : top} ${x} ${i % 2 ? low : top}`).join("");
  return (
    <svg viewBox="0 0 400 76" className={className} aria-hidden>
      <path pathLength={1} className="draw" d={`M${10 - h} ${low}${path}`} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      {xs.map((x, i) => {
        const y = i % 2 ? low - 8 : top + 26;
        const color = i % 2 ? "#6db1ff" : "#ff5a64";
        return slalom ? (
          <path key={x} d={`M${x} ${y}v-18`} stroke={color} strokeWidth="3.5" strokeLinecap="round" />
        ) : (
          <g key={x}>
            <path d={`M${x - 9} ${y}v-20M${x + 9} ${y}v-20`} stroke={color} strokeWidth="2.5" strokeLinecap="round" />
            <path d={`M${x - 9} ${y - 19}h18v10h-18z`} fill={color} />
          </g>
        );
      })}
    </svg>
  );
}

/** Ta sama trasa w poziomie, na telefon. */
export function CourseStrip({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 390 76" className={className} aria-hidden>
      <path
        pathLength={1}
        className="draw"
        d="M-10 38 C10 38 14 12 40 12 C74 12 70 64 104 64 C138 64 134 12 168 12 C202 12 198 64 232 64 C266 64 262 12 296 12 C330 12 326 64 360 64 C384 64 388 44 402 38"
        fill="none"
        stroke="#fff"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {[40, 104, 168, 232, 296, 360].map((x, i) => {
        const y = i % 2 ? 50 : 40;
        const color = i % 2 ? "#6db1ff" : "#ff5a64";
        return (
          <g key={x} className="pop" style={{ "--i": i } as React.CSSProperties}>
            <path d={`M${x - 9} ${y}V${y - 20}M${x + 9} ${y}V${y - 20}`} stroke={color} strokeWidth="2.5" strokeLinecap="round" />
            <path d={`M${x - 9} ${y - 19}h18v10h-18z`} fill={color} />
          </g>
        );
      })}
    </svg>
  );
}
