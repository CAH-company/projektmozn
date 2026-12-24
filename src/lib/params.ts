export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Liczba z adresu, o ile jest na liście dozwolonych; inaczej wartość domyślna. */
export function pickNumber(value: string | string[] | undefined, allowed: number[], fallback: number) {
  const n = Number(value);
  return value !== undefined && allowed.includes(n) ? n : fallback;
}
