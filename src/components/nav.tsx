"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/ranking", label: "Ranking", icon: "M4 20V11h4v9M10 20V4h4v16M16 20v-6h4v6" },
  { href: "/kluby", label: "Kluby", icon: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" },
  { href: "/zawody", label: "Zawody", icon: "M6 21V4M6 4h12l-3 4 3 4H6" },
  { href: "/szukaj", label: "Szukaj", icon: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5" },
];

const ACTIVE: Record<string, string[]> = { "/kluby": ["/klub"], "/szukaj": ["/zawodnik"] };

export function Nav() {
  const path = usePathname();
  const on = (href: string) => [href, ...(ACTIVE[href] ?? [])].some((p) => path === p || path.startsWith(`${p}/`));
  return (
    <>
      <header className="bg-deep text-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="font-head text-xl font-bold focus-visible:outline-ice">
            Liga MOZN <span className="font-semibold text-ice">wyniki</span>
          </Link>
          <nav aria-label="Główna" className="hidden gap-1 md:flex">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={on(l.href) ? "page" : undefined}
                className="rounded-md px-3 py-2 font-medium hover:bg-white/15 focus-visible:outline-ice aria-[current=page]:bg-white aria-[current=page]:text-deep"
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <nav
        aria-label="Główna, telefon"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on(l.href) ? "page" : undefined}
            className="flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-mute aria-[current=page]:text-brand"
          >
            <svg viewBox="0 0 24 24" className="size-6 fill-none stroke-current stroke-2" strokeLinejoin="round" aria-hidden>
              <path d={l.icon} />
            </svg>
            {l.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
