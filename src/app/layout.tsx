import "@fontsource-variable/archivo/wdth.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Nav } from "@/components/nav";
import "./globals.css";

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
        <main id="tresc" className="flex-1 pb-12">
          {children}
        </main>
        <footer className="border-t border-line bg-snow text-sm text-mute">
          <div className="wrap flex flex-wrap gap-x-6 gap-y-2 py-5">
            <p>Strona nieoficjalna. Źródło danych: wyniki publikowane na mozn.pl.</p>
            <Link href="/o-stronie" className="underline underline-offset-2 hover:text-brand">
              Zasady liczenia i dane osobowe
            </Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
