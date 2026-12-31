import "@fontsource-variable/archivo/wdth.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Nav } from "@/components/nav";
import "./globals.css";

const LINKS = [
  { href: "/ranking", label: "Ranking" },
  { href: "/kluby", label: "Kluby" },
  { href: "/zawody", label: "Zawody" },
  { href: "/szukaj", label: "Szukaj" },
  { href: "/jak-korzystac", label: "Jak korzystać" },
];

export const metadata: Metadata = {
  title: { default: "Liga MOZN: wyniki i rankingi", template: "%s | Liga MOZN wyniki" },
  description: "Nieoficjalna wyszukiwarka wyników Ligi MOZN: zawodnicy, kluby, zawody i rankingi od 2021 roku.",
  // Wyniki dotyczą głównie dzieci, dlatego strona nie trafia do wyszukiwarek.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0a2547" };

/** Dane pochodzą z bazy i zmieniają się zaraz po dodaniu zawodów. */
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl" className="antialiased">
      <body className="flex min-h-dvh flex-col pb-16 md:pb-0">
        <a href="#tresc" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">
          Przejdź do treści
        </a>
        <Nav />
        <main id="tresc" className="flex-1 pb-14 md:pb-20">
          {children}
        </main>
        <footer className="bg-night text-white">
          <div className="wrap grid gap-x-10 gap-y-6 py-8 md:grid-cols-2 md:py-10">
            <div>
              <p className="text-lg font-bold [font-stretch:112%]">Liga MOZN</p>
              <p className="mt-1 max-w-sm text-sm text-white/75">Strona nieoficjalna. Źródło danych: wyniki publikowane na mozn.pl.</p>
            </div>
            <nav aria-label="Stopka" className="md:justify-self-end">
              <ul className="flex flex-wrap gap-x-6 text-sm font-semibold">
                {LINKS.map((l) => (
                  <li key={l.href} className="max-md:hidden">
                    <Link href={l.href} className="inline-flex min-h-8 items-center text-white/85 hover:text-white focus-visible:outline-ice">
                      {l.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/o-stronie" className="inline-flex min-h-8 items-center text-white/85 underline-offset-3 hover:text-white focus-visible:outline-ice max-md:underline">
                    Zasady i dane osobowe
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
