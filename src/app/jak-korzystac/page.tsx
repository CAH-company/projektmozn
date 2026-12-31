import { FlagPennantIcon, MagnifyingGlassIcon, PersonSimpleSkiIcon, RankingIcon, ShieldChevronIcon } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { Tabs } from "@/components/filters";
import { FilterRow, Name, PageHead } from "@/components/ui";
import { yearsLabel } from "@/lib/filters";
import { seasonLabel } from "@/lib/format";
import { bestOf, LETTERS, pointsForPlace, SEASON_RULES } from "@/lib/league/rules";
import type { SearchParams } from "@/lib/params";
import { getSeasons } from "@/lib/server/queries";

export const metadata: Metadata = { title: "Jak korzystać" };

const STEPS = {
  rodzic: [
    { title: "Znajdź swoje dziecko", text: "Wpisz nazwisko albo jego fragment. Polskie znaki nie są potrzebne.", where: "Szukaj", href: "/szukaj" },
    { title: "Sprawdź, które ma miejsce", text: "Na górze profilu jest miejsce w całej kategorii i osobno wśród rówieśników z rocznika.", where: "Szukaj, potem nazwisko", href: "/szukaj" },
    { title: "Zobacz wynik z zawodów", text: "Wybierz edycję, a potem płeć i kategorię dziecka. Zobaczysz czas, stratę do zwycięzcy i punkty.", where: "Zawody, potem edycja", href: "/zawody" },
    { title: "Zobacz, jak idzie w sezonie", text: "Wykres pokazuje miejsca od najstarszego startu do najnowszego. Pod nim jest historia startów.", where: "Szukaj, potem nazwisko i Zajmowane miejsca", href: "/szukaj" },
  ],
  trener: [
    { title: "Sprawdź swój klub", text: "Miejsce klubu, punkty, podia i lista zawodników z punktami w wybranym sezonie.", where: "Kluby, potem nazwa klubu", href: "/kluby" },
    { title: "Porównaj przejazdy", text: "Przy dwóch przejazdach widać oba czasy. Najlepszy czas przejazdu jest niebieski.", where: "Zawody, potem edycja", href: "/zawody" },
    { title: "Porównaj gigant i slalom", text: "Średnie miejsce, podia i średnia strata do zwycięzcy, osobno dla obu konkurencji.", where: "Szukaj, potem nazwisko i Statystyki", href: "/szukaj" },
    { title: "Sprawdź trasy", text: "Godzina startu, ustawiacz i liczba bramek w każdym przejeździe, jeśli podał je organizator.", where: "Zawody, potem edycja i Trasy", href: "/zawody" },
  ],
};

const PLACES = [
  { Icon: RankingIcon, title: "Ranking", href: "/ranking", text: "Miejsca i punkty zawodników w sezonie, osobno dla każdej kategorii." },
  { Icon: ShieldChevronIcon, title: "Kluby", href: "/kluby", text: "Suma punktów każdego klubu. Po wejściu w klub widać zawodników z punktami." },
  { Icon: FlagPennantIcon, title: "Zawody", href: "/zawody", text: "Wyniki każdej edycji: miejsca, czasy, straty, a w zakładce Trasy godziny startu i liczba bramek." },
  { Icon: MagnifyingGlassIcon, title: "Szukaj", href: "/szukaj", text: "Wyszukiwanie po nazwisku albo nazwie klubu." },
  { Icon: PersonSimpleSkiIcon, title: "Profil zawodnika", href: null, text: "Otwiera się po kliknięciu nazwiska. Zawiera wszystkie starty, wykres miejsc i statystyki." },
];

/** Zmyślony przykład: 8 startów, z których liczy się 7. */
const EXAMPLE = [80, 60, 50, 45, 40, 60, 100, 50];
const DROPPED = 4;

const H2 = "mb-3 text-xl md:text-2xl";

/** Te same znaki co na wykresie w profilu (form-chart.tsx). */
const dot = (place: number, fill: string, ink: string) => (
  <>
    <circle cx="13" cy="13" r="12" fill={fill} />
    <text x="13" y="17.5" textAnchor="middle" fontSize="13" fontWeight="700" fill={ink}>
      {place}
    </text>
  </>
);
const SIGNS = [
  { text: "Zwycięstwo", mark: dot(1, "#f2c230", "#3d2c00") },
  { text: "Zajęte miejsce, im wyżej na wykresie, tym lepiej", mark: dot(6, "#166dd6", "#fff") },
  { text: "Zawodnik nie ukończył przejazdu", mark: <path d="M8 8l10 10M18 8L8 18" stroke="#55667b" strokeWidth="3" strokeLinecap="round" /> },
  { text: "Dyskwalifikacja", mark: <rect x="8" y="8" width="10" height="10" fill="#55667b" /> },
  { text: "Brak startu", mark: <circle cx="13" cy="13" r="5" fill="#fff" stroke="#55667b" strokeWidth="2.5" /> },
];

function Pairs({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="divide-y divide-line border-b border-line">
      {rows.map(([a, b]) => (
        <div key={a} className="flex justify-between gap-3 py-2">
          <dt>{a}</dt>
          <dd className="font-bold">{b}</dd>
        </div>
      ))}
    </dl>
  );
}

function Question({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="border-b border-line">
      <summary className="min-h-12 cursor-pointer content-center py-2 font-bold hover:text-brand">{title}</summary>
      <p className="max-w-prose pb-4">{children}</p>
    </details>
  );
}

export default async function Guide({ searchParams }: { searchParams: SearchParams }) {
  const role = (await searchParams).dla === "trener" ? "trener" : "rodzic";
  const season = (await getSeasons())[0]?.year ?? Math.max(...Object.keys(SEASON_RULES).map(Number));
  // Limit z pełnego kalendarza, tak jak w trakcie sezonu.
  const older = bestOf(season, 7, 0, false);
  const younger = bestOf(season, 1, 0, false);
  return (
    <>
      <PageHead title="Jak korzystać">Co jest gdzie w aplikacji i jak czytać wyniki.</PageHead>
      <FilterRow>
        <Tabs
          label="Dla kogo"
          options={[
            { text: "Dla rodzica", href: "/jak-korzystac", active: role === "rodzic" },
            { text: "Dla trenera", href: "/jak-korzystac?dla=trener", active: role === "trener" },
          ]}
        />
      </FilterRow>
      <div className="wrap space-y-12 pt-7">
        <section className="results">
          <h2 className={H2}>Najczęściej potrzebne {role === "rodzic" ? "rodzicom" : "trenerom"}</h2>
          <ul className="grid gap-x-14 md:grid-cols-2">
            {STEPS[role].map((s) => (
              <li key={s.title} className="border-b border-line py-3.5">
                <h3 className="text-lg [font-stretch:100%]">{s.title}</h3>
                <p className="mt-1">{s.text}</p>
                <Link href={s.href} className="link inline-flex min-h-11 items-center">
                  {s.where}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="grid gap-x-14 gap-y-12 md:grid-cols-2">
          <section>
            <h2 className={H2}>Co jest gdzie</h2>
            <ul className="divide-y divide-line border-b border-line">
              {PLACES.map(({ Icon, title, href, text }) => (
                <li key={title} className="flex gap-3.5 py-3.5">
                  <Icon size={26} className="shrink-0 text-brand" aria-hidden />
                  <div className="min-w-0">
                    <h3 className="text-lg [font-stretch:100%]">
                      {href ? (
                        <Link href={href} className="hover:text-brand">
                          {title}
                        </Link>
                      ) : (
                        title
                      )}
                    </h3>
                    <p>{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className={H2}>Jak czytać ranking</h2>
            <div className="rounded-lg bg-snow p-4">
              <p className="flex items-baseline justify-between gap-3">
                <span>
                  <Name>Nowak Anna</Name>
                </span>
                <span className="text-xl font-bold">{EXAMPLE.reduce((n, v, i) => (i === DROPPED ? n : n + v), 0)}</span>
              </p>
              <ol className="mt-2 grid grid-cols-8 text-center">
                {EXAMPLE.map((v, i) => (
                  <li key={i}>
                    <span className="block text-sm text-mute">{i + 1}</span>
                    <span className={i === DROPPED ? "text-mute line-through" : v >= 60 ? "font-bold text-brand" : "font-semibold"}>{v}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-2.5 text-sm text-mute">Zmyślony przykład: 8 startów, liczy się 7 najlepszych.</p>
            </div>
            <ul className="mt-4 list-disc space-y-2 pl-5">
              <li>Górny rząd to numery edycji, pod nimi są punkty.</li>
              <li>
                <span className="text-mute line-through">Przekreślone</span> punkty nie wchodzą do sumy, bo zawodnik ma lepsze starty.
              </li>
              <li>
                <strong className="text-brand">Niebieskie</strong> punkty to 60 lub więcej, czyli podium.
              </li>
              <li>Puste miejsce oznacza, że nie ma wyniku z tej edycji.</li>
            </ul>
          </section>

          <section>
            <h2 className={H2}>Znaki na wykresie miejsc</h2>
            <ul className="space-y-1">
              {SIGNS.map((s) => (
                <li key={s.text} className="flex min-h-9 items-center gap-3">
                  <svg width="26" height="26" className="shrink-0" aria-hidden>
                    {s.mark}
                  </svg>
                  {s.text}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className={H2}>Punkty za miejsce</h2>
            <Pairs rows={[1, 2, 3, 10, 30].map((p) => [`${p}. miejsce`, `${pointsForPlace(p)} pkt`])} />
            <p className="mt-2.5 text-mute">Od 31. miejsca nie ma punktów.</p>
          </section>

          <section>
            <h2 className={H2}>Kategorie w sezonie {seasonLabel(season)}</h2>
            <Pairs rows={LETTERS.map((l) => [`Junior ${l}`, yearsLabel(season, l)])} />
          </section>

          <section>
            <h2 className={H2}>Częste pytania</h2>
            <Question title="Dlaczego nie widzę dziecka w rankingu?">
              Ranking pokazuje tylko osoby z punktami, a punktuje pierwszych 30 miejsc. Sprawdź też kategorię i sezon. Wszystkie starty są w
              profilu zawodnika, który znajdziesz przez Szukaj.
            </Question>
            <Question title="Dlaczego suma jest mniejsza niż wszystkie punkty?">
              Do generalki liczy się tylko część startów. Przy pełnym kalendarzu sezonu {seasonLabel(season)} jest to {older} najlepszych u
              juniorów A–D i {younger} u juniorów E–F.
            </Question>
            <Question title="Czy to oficjalne wyniki?">Nie. Dane pochodzą z wyników publikowanych na mozn.pl i to one rozstrzygają.</Question>
            <Question title="Jak poprawić lub usunąć dane?">
              Informacje znajdziesz na stronie{" "}
              <Link href="/o-stronie" className="link">
                Zasady i dane osobowe
              </Link>
              .
            </Question>
          </section>
        </div>
      </div>
    </>
  );
}
