import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";

export interface Fact {
  label: string;
  value: React.ReactNode;
  note?: React.ReactNode;
}

/** Ciemny nagłówek podstrony: tytuł i najważniejsze fakty. */
export function PageHead({ title, facts, children }: { title: string; facts?: Fact[]; children?: React.ReactNode }) {
  return (
    <div className="bg-night text-white">
      <div className="wrap pt-3 pb-5 md:pt-8 md:pb-8">
        <h1 className="text-[1.75rem] md:text-[2.75rem]">{title}</h1>
        {children && <div className="mt-1 text-white/80 md:text-lg">{children}</div>}
        {facts && (
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/20 pt-4 md:mt-7 md:flex md:gap-x-0 md:pt-5">
            {facts.map((f) => (
              <div key={f.label} className="min-w-0 md:flex-1 md:border-l md:border-white/20 md:px-5 md:first:border-0 md:first:pl-0">
                <dt className="text-sm text-white/75">{f.label}</dt>
                <dd className="text-xl leading-tight font-bold">
                  {f.value}
                  {f.note && <span className="mt-0.5 block text-sm font-normal text-white/75">{f.note}</span>}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}

/** Pasek filtrów zaraz pod nagłówkiem: zawsze w tym samym miejscu, sezon zawsze pierwszy. */
export function FilterRow({ children, sticky }: { children: React.ReactNode; sticky?: boolean }) {
  return (
    <div className={`border-b border-line bg-white ${sticky ? "sticky top-0 z-20" : ""}`}>
      <div className="wrap flex flex-wrap items-stretch gap-x-3.5 sm:gap-x-6 [&>nav.grid]:w-full">{children}</div>
    </div>
  );
}

/** Na telefonie i tablecie druga linia paska filtrów, na komputerze ta sama. */
export const GenderTabs = ({ children }: { children: React.ReactNode }) => (
  <div className="flex border-line max-lg:-mx-4 max-lg:w-[calc(100%+2rem)] max-lg:border-t max-lg:px-4 lg:border-l lg:pl-6">{children}</div>
);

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

/** Rząd liczb. */
export function Figures({ items }: { items: { value: React.ReactNode; label: string }[] }) {
  return (
    <dl className="grid grid-cols-3 gap-x-4 gap-y-5 md:grid-cols-6">
      {items.map((x) => (
        <div key={x.label} className="flex flex-col-reverse justify-end">
          <dt className="text-sm leading-tight text-mute">{x.label}</dt>
          <dd className="text-2xl font-bold">{x.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export const Empty = ({ children }: { children: React.ReactNode }) => <p className="py-10 text-center text-mute">{children}</p>;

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
