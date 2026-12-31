const DATE = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const SHORT = new Intl.DateTimeFormat("pl-PL", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });

export const longDate = (iso: string) => DATE.format(new Date(`${iso}T00:00:00Z`));
export const shortDate = (iso: string) => SHORT.format(new Date(`${iso}T00:00:00Z`));

/** setne sekundy → „1:18,04” albo „38,35” */
export function time(cs: number | null): string {
  if (cs == null) return "–";
  const min = Math.floor(cs / 6000);
  const rest = ((cs % 6000) / 100).toFixed(2).replace(".", ",");
  return min ? `${min}:${rest.padStart(5, "0")}` : rest;
}

export const gap = (total: number | null, best: number | null) =>
  total == null || best == null ? null : total === best ? "" : `+${time(total - best)}`;

export const decimal = (n: number | null) =>
  n == null ? "–" : n.toLocaleString("pl-PL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const number = (n: number) => n.toLocaleString("pl-PL");

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV"];
export const roman = (n: number) => ROMAN[n] ?? String(n);

/** odmiana: plural(5, "start", "starty", "startów") */
export function plural(n: number, one: string, few: string, many: string) {
  const d = n % 10;
  const h = n % 100;
  const word = n === 1 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
  return `${number(n)} ${word}`;
}

/** sezon 2027 → „2026/27” */
export const seasonLabel = (year: number) => `${year - 1}/${String(year).slice(2)}`;

export const eventName = (e: { kind: string; no: number; season: number }) =>
  e.kind === "ofla" ? `OFLA ${e.season}` : `${roman(e.no)} edycja`;

/** Czas wpisany ręcznie, np. „38,35” albo „1:18,04” → setne sekundy; puste pole = null, błędny zapis = undefined */
export function parseTimeInput(text: string): number | null | undefined {
  if (!text.trim()) return null;
  const m = text.trim().match(/^(?:(\d{1,2}):)?(\d{1,2})[.,](\d{2})$/);
  if (!m || (m[1] && +m[2] > 59)) return undefined;
  return +(m[1] ?? 0) * 6000 + +m[2] * 100 + +m[3];
}
