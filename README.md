# Liga MOZN: wyniki

Nieoficjalna wyszukiwarka wyników Ligi MOZN: zawodnicy, kluby, zawody i rankingi od sezonu 2020/21, z panelem admina do dodawania wyników z PDF.

Next.js (App Router), Postgres (Supabase), Tailwind, Vercel.

## Uruchomienie lokalne

```
npm install
npm run dev
```

Bez `DATABASE_URL` aplikacja używa lokalnej bazy z `data/pglite`, a panel `/admin` działa w `next dev` bez logowania. Bazę buduje z plików PDF `npm run db:local`.

**Katalog `data/` zawiera dane osobowe (głównie dzieci) i nie trafia do repozytorium.** Nie wpisuj nazwisk zawodników w kodzie, testach ani opisach commitów.

## Sprawdzanie

| Polecenie | Co robi |
| --- | --- |
| `npm test` | zasady punktacji, formatowanie, wgrywanie plików i poprawianie wyników |
| `npm run check:history` | porównuje przeliczone rankingi z oficjalnymi (wymaga `data/pdf`) |
| `npx tsx scripts/check-import.ts` | wgrywa ostatnią edycję drogą panelu i porównuje rankingi |
| `npx tsx scripts/courses.ts --write` | uzupełnia trasy i drabinki slalomu równoległego z PDF-ów (po `seed.ts`; `--remote` dla bazy produkcyjnej) |

## Wdrożenie

1. Migracje z `supabase/migrations` do projektu Supabase.
2. Zmienne z `.env.example` w Vercel.
3. Import historii do pustej bazy: `npx tsx scripts/seed.ts --remote` z ustawionym `DATABASE_URL`.
4. Konto admina w Supabase Auth i jego e-mail w tabeli `admins`. Publiczną rejestrację w Supabase Auth trzeba wyłączyć.

## Zasady

- Konkurencja: dwa przejazdy to slalom, jeden to gigant. Wyjątki admin zaznacza przy dodawaniu albo później w panelu przez „Edytuj”.
- Zawody mogą mieć dowolną liczbę plików i dowolny podział na grupy (np. 1–4 i 6–12). Zawody bez wyników widać tylko w panelu.
- Limity zaliczanych startów dla sezonów: `src/lib/league/rules.ts`.
- Punkty zawodnika idą do klubu z jego ostatniego startu w sezonie, tak jak w rankingach MOZN.
- W zakończonych sezonach obowiązują punkty z oficjalnych rankingów.
