import Link from "next/link";
import { groupAge, isGirls } from "@/lib/league/rules";
import { seasonLabel } from "@/lib/format";
import type { Season } from "@/lib/server/queries";

export function Pills({ label, items }: { label: string; items: { href: string; text: string; active: boolean }[] }) {
  return (
    <nav aria-label={label} className="scroller -mx-4 px-4 py-1">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          scroll={false}
          aria-current={i.active ? "true" : undefined}
          className="flex min-h-10 shrink-0 items-center rounded-lg border border-line bg-white px-3.5 font-medium whitespace-nowrap hover:border-brand aria-[current=true]:border-brand aria-[current=true]:bg-brand aria-[current=true]:text-white"
        >
          {i.text}
        </Link>
      ))}
    </nav>
  );
}

export function SeasonPills({ seasons, active, href }: { seasons: Season[]; active: number; href: (year: number) => string }) {
  return (
    <Pills
      label="Sezon"
      items={seasons.map((s) => ({ href: href(s.year), text: seasonLabel(s.year), active: s.year === active }))}
    />
  );
}

/** Wybór grupy: najpierw płeć, potem kategoria wiekowa. */
export function GroupPicker({ groups, active, href }: { groups: number[]; active: number; href: (group: number) => string }) {
  const girls = isGirls(active);
  const pair = girls ? active + 1 : active - 1;
  const same = groups.filter((g) => isGirls(g) === girls);
  const other = groups.filter((g) => isGirls(g) !== girls);
  const swap = other.includes(pair) ? pair : other[0];
  return (
    <div className="space-y-1">
      <Pills
        label="Płeć"
        items={[
          { text: "Dziewczęta", active: girls, group: girls ? active : swap },
          { text: "Chłopcy", active: !girls, group: girls ? swap : active },
        ]
          .filter((x) => x.group)
          .map((x) => ({ text: x.text, active: x.active, href: href(x.group) }))}
      />
      <Pills label="Kategoria" items={same.map((g) => ({ href: href(g), text: groupAge(g), active: g === active }))} />
    </div>
  );
}

export function Place({ n }: { n: number | null }) {
  const medal = n === 1 ? "bg-brand text-white" : n === 2 ? "bg-[#cfe2f8] text-night" : n === 3 ? "bg-coral/45 text-night" : "";
  return (
    <span className={`num inline-flex size-8 shrink-0 items-center justify-center rounded-md text-lg font-bold ${medal}`}>
      {n ?? "–"}
    </span>
  );
}

export function ClubLink({ name, slug }: { name: string | null; slug: string | null }) {
  if (!name || !slug) return <>{name ?? "bez klubu"}</>;
  return (
    <Link href={`/klub/${slug}`} className="underline-offset-2 hover:text-brand hover:underline">
      {name}
    </Link>
  );
}

export function Stat({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className="card px-4 py-3">
      <p className="num text-3xl font-bold text-deep">{value}</p>
      <p className="text-sm text-mute">{label}</p>
    </div>
  );
}

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="card px-4 py-8 text-center text-mute">{children}</p>
);

export function SearchForm({ value = "", autoFocus = false }: { value?: string; autoFocus?: boolean }) {
  return (
    <form action="/szukaj" role="search" className="flex gap-2">
      <label htmlFor="q" className="sr-only">
        Nazwisko zawodnika lub nazwa klubu
      </label>
      <input
        id="q"
        name="q"
        type="search"
        defaultValue={value}
        autoFocus={autoFocus}
        placeholder="Nazwisko albo klub"
        autoComplete="off"
        className="field text-ink"
      />
      <button className="btn border border-white/40">Szukaj</button>
    </form>
  );
}
