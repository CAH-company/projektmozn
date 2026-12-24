import type { Metadata } from "next";

export const metadata: Metadata = { title: "Zasady liczenia i dane osobowe" };

export default function About() {
  const contact = process.env.CONTACT_EMAIL;
  return (
    <div className="wrap space-y-6 pt-6 [&>*]:max-w-prose [&_h2]:mb-2 [&_h2]:text-2xl [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
      <h1 className="text-3xl font-bold">Zasady liczenia i dane osobowe</h1>
      <p>
        To nieoficjalna strona z wynikami Ligi MOZN. Rozstrzygają wyłącznie wyniki i rankingi publikowane przez Małopolski Okręgowy Związek
        Narciarski na mozn.pl.
      </p>
      <section>
        <h2>Jak liczymy punkty</h2>
        <ul>
          <li>Punktuje pierwszych 30 miejsc: od 100 punktów za zwycięstwo do 1 punktu za 30. miejsce. Ten sam czas daje te same punkty.</li>
          <li>Generalka łączy wszystkie konkurencje. W sezonie 2026/27 liczy się 7 najlepszych startów u juniorów A–D i 5 u juniorów E–F.</li>
          <li>W klasyfikacji slalomu liczą się 3 najlepsze starty.</li>
          <li>Ranking samego giganta to nasze nieoficjalne zestawienie: suma punktów ze wszystkich gigantów.</li>
          <li>Jeśli w sezonie odbędzie się mniej zawodów, limit zmniejsza się zgodnie z regulaminem.</li>
          <li>Klub dostaje sumę zaliczonych punktów swoich zawodników. O przynależności decyduje klub z ostatniego startu w sezonie.</li>
          <li>W zakończonych sezonach używamy punktów z oficjalnych rankingów.</li>
        </ul>
      </section>
      <section>
        <h2>Dane osobowe</h2>
        <p>
          Pokazujemy tylko to, co organizator publikuje w wynikach: imię i nazwisko, rocznik, klub i rezultaty. Strona nie jest widoczna w
          wyszukiwarkach internetowych.
        </p>
        {contact && (
          <p className="mt-2">
            Aby poprawić lub usunąć dane, napisz na{" "}
            <a href={`mailto:${contact}`} className="text-brand underline">
              {contact}
            </a>
            .
          </p>
        )}
      </section>
    </div>
  );
}
