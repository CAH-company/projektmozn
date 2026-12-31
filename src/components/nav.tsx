"use client";

import { FlagPennantIcon, MagnifyingGlassIcon, PersonSimpleSkiIcon, QuestionIcon, RankingIcon, ShieldChevronIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** `short` to krótszy podpis na dolnym pasku telefonu. */
const LINKS: { href: string; label: string; short?: string; Icon: typeof RankingIcon }[] = [
  { href: "/ranking", label: "Ranking", Icon: RankingIcon },
  { href: "/kluby", label: "Kluby", Icon: ShieldChevronIcon },
  { href: "/zawody", label: "Zawody", Icon: FlagPennantIcon },
  { href: "/szukaj", label: "Szukaj", Icon: MagnifyingGlassIcon },
  { href: "/jak-korzystac", label: "Jak korzystać", short: "Pomoc", Icon: QuestionIcon },
];

const ACTIVE: Record<string, string[]> = { "/kluby": ["/klub"] };

export function Nav() {
  const path = usePathname();
  const on = (href: string) => [href, ...(ACTIVE[href] ?? [])].some((p) => path === p || path.startsWith(`${p}/`));
  return (
    <>
      <header className="bg-night text-white">
        <div className="wrap flex h-14 items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold [font-stretch:112%] focus-visible:outline-ice">
            <PersonSimpleSkiIcon size={26} weight="bold" className="text-ice" aria-hidden />
            Liga MOZN
          </Link>
          <nav aria-label="Główna" className="-mr-3 hidden h-full md:flex lg:-mr-4">
            {LINKS.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={on(href) ? "page" : undefined}
                className="relative flex items-center gap-2 px-3 font-semibold text-white/80 transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-1 after:origin-left after:scale-x-0 after:bg-ice after:transition-transform after:duration-300 hover:text-white focus-visible:outline-ice aria-[current=page]:text-white aria-[current=page]:after:scale-x-100 lg:px-4 lg:after:inset-x-4"
              >
                <Icon size={20} weight={on(href) ? "fill" : "regular"} aria-hidden />
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <nav
        aria-label="Główna, telefon"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {LINKS.map(({ href, label, short, Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={on(href) ? "page" : undefined}
            className="group flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-mute aria-[current=page]:text-brand"
          >
            <Icon
              size={26}
              weight={on(href) ? "fill" : "regular"}
              className="transition-transform duration-200 group-active:scale-90 group-aria-[current=page]:-translate-y-0.5"
              aria-hidden
            />
            {short ?? label}
          </Link>
        ))}
      </nav>
    </>
  );
}
