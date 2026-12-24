import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";

/** Ciemny pas z tytułem, wspólny dla wszystkich podstron. */
export function PageHead({ title, aside, children }: { title: string; aside?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="bg-night text-white">
      <div className="wrap flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pt-5 pb-5 md:pt-8">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] md:text-4xl">{title}</h1>
          {children && <div className="mt-1.5 text-white/80">{children}</div>}
        </div>
        {aside}
      </div>
    </div>
  );
}

const MEDAL = ["", "bg-[#f2c230] text-[#3d2c00]", "bg-[#c9d3dd] text-[#1d2935]", "bg-[#d99a66] text-[#351a04]"];

export function Place({ n }: { n: number | null }) {
  const medal = n && n <= 3 ? `rounded-full ${MEDAL[n]}` : "";
  return <span className={`inline-flex size-8 shrink-0 items-center justify-center text-[1.05rem] font-bold ${medal}`}>{n ?? "–"}</span>;
}

/** Nazwisko mocniej, imię lżej. */
export function Name({ children }: { children: string }) {
  const i = children.lastIndexOf(" ");
  if (i < 0) return <span className="font-bold">{children}</span>;
  return (
    <>
      <span className="font-bold">{children.slice(0, i)}</span> {children.slice(i + 1)}
    </>
  );
}

export function ClubLink({ name, slug }: { name: string | null; slug: string | null }) {
  if (!name || !slug) return <>{name ?? "bez klubu"}</>;
  return (
    <Link href={`/klub/${slug}`} prefetch={false} className="underline-offset-2 hover:text-brand hover:underline">
      {name}
    </Link>
  );
}

/** Rząd liczb oddzielonych kreskami. */
export function Figures({ items }: { items: { value: React.ReactNode; label: string }[] }) {
  return (
    <dl className="sheet stagger grid grid-cols-3 gap-px bg-line md:grid-cols-6">
      {items.map((x, i) => (
        <div key={x.label} style={{ "--i": i } as React.CSSProperties} className="flex flex-col-reverse justify-end bg-white px-3 py-3 md:px-4">
          <dt className="text-sm leading-tight text-mute">{x.label}</dt>
          <dd className="text-2xl font-bold md:text-[1.75rem]">{x.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="sheet px-4 py-10 text-center text-mute">{children}</p>
);

export function SearchForm({ value = "", autoFocus = false }: { value?: string; autoFocus?: boolean }) {
  return (
    <form action="/szukaj" role="search" className="flex rounded-lg bg-white p-1 ring-1 ring-[#9fb2c8] focus-within:ring-3 focus-within:ring-ice">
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
        className="min-h-11 w-full min-w-0 bg-transparent px-3 text-base text-ink outline-none placeholder:text-mute"
      />
      <button className="btn px-4">
        <MagnifyingGlassIcon size={20} weight="bold" aria-hidden />
        Szukaj
      </button>
    </form>
  );
}
