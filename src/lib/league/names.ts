import FIRST_NAMES from "./first-names.json";

const fold = (s: string) => s.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/\p{M}/gu, "");

/** Klucz zawodnika niezależny od kolejności imienia i nazwiska, znaków diakrytycznych i łączników. */
export const personKey = (name: string) =>
  fold(name).replace(/[^a-z]+/g, " ").trim().split(" ").sort().join(" ");

/** Klucz klubu: „KKN Siepraw Ski” = „KKN Siepraw-Ski”, „KS AZS Zakopane” = „KS AZS ZAKOPANE”. */
export const clubKey = (name: string) => fold(name).replace(/[^a-z0-9]/g, "");

export const slugify = (s: string) => fold(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const searchText = (s: string) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();

export function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/**
 * Imiona: lista popularnych oraz wyrazy, które w tym zbiorze powtarzają się przy wielu różnych nazwiskach.
 * Nazwisko łączy się zwykle tylko z kilkoma imionami rodzeństwa.
 */
export function givenNames(names: string[]): Set<string> {
  const partners = new Map<string, Set<string>>();
  for (const name of names) {
    const w = name.toLowerCase().split(/\s+/);
    if (w.length !== 2) continue;
    for (const [a, b] of [[w[0], w[1]], [w[1], w[0]]]) partners.set(a, (partners.get(a) ?? new Set()).add(b));
  }
  const count = (w: string) => partners.get(w)?.size ?? 0;
  const out = new Set<string>(FIRST_NAMES);
  for (const name of names) {
    const w = name.toLowerCase().split(/\s+/);
    if (w.length !== 2) continue;
    const [x, y] = count(w[0]) > count(w[1]) ? w : [w[1], w[0]];
    if (count(x) >= 4 && count(x) >= 2 * count(y)) out.add(x);
  }
  return out;
}

/** Zapis „Nazwisko Imię”. Zmienia kolejność tylko wtedy, gdy pierwszy wyraz na pewno jest imieniem, a ostatni nie. */
export function orderName(name: string, given: Set<string>): string {
  const w = name.replace(/\s+-\s+/g, "-").trim().split(/\s+/);
  const isGiven = (x: string) => given.has(x.toLowerCase());
  if (w.length < 2 || !isGiven(w[0]) || isGiven(w[w.length - 1])) return w.join(" ");
  const k = w.length > 2 && isGiven(w[1]) ? 2 : 1;
  return [...w.slice(k), ...w.slice(0, k)].join(" ");
}
