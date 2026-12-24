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
