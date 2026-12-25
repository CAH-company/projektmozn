"use client";

import { CalendarBlankIcon, CaretDownIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import type { Option } from "@/lib/filters";

/** Przełącznik z jedną wybraną wartością; zaznaczenie przesuwa się od razu, wyniki dochodzą po chwili. */
export function Segments({ label, showLabel, options }: { label: string; showLabel?: boolean; options: Option[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [index, setIndex] = useOptimistic(options.findIndex((o) => o.active));
  const n = options.length;
  return (
    <nav aria-label={label} data-pending={pending} className={showLabel ? "flex items-center gap-3" : ""}>
      {showLabel && <span className="block shrink-0 text-sm font-semibold text-mute">{label}</span>}
      <div className="relative grid flex-1 rounded-lg bg-snow p-1" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {index >= 0 && (
          <span
            aria-hidden
            className="absolute inset-y-1 left-1 rounded-md bg-brand transition-transform duration-300 ease-out"
            style={{ width: `calc((100% - 0.5rem) / ${n})`, transform: `translateX(${index * 100}%)` }}
          />
        )}
        {options.map((o, i) =>
          o.disabled ? (
            <span key={o.text} aria-disabled className="flex min-h-10 flex-col items-center justify-center font-semibold text-mute/50">
              {o.text}
            </span>
          ) : (
            <Link
              key={o.text}
              href={o.href}
              scroll={false}
              prefetch={false}
              aria-current={i === index ? "true" : undefined}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                start(() => {
                  setIndex(i);
                  router.push(o.href, { scroll: false });
                });
              }}
              className="relative flex min-h-10 flex-col items-center justify-center rounded-md leading-tight font-semibold text-ink transition-colors duration-200 hover:text-brand aria-[current=true]:text-white"
            >
              <span className={o.text.length > 4 && n > 4 ? "max-md:text-sm" : ""}>{o.text}</span>
              {o.sub && <span className="text-xs font-medium opacity-80">{o.sub}</span>}
            </Link>
          ),
        )}
      </div>
    </nav>
  );
}

/** Zakładki z podkreśleniem: lżejsze niż Segments, dla wyborów drugiego planu. */
export function Tabs({ label, options }: { label: string; options: Option[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [index, setIndex] = useOptimistic(options.findIndex((o) => o.active));
  return (
    <nav aria-label={label} data-pending={pending} className="flex gap-x-6">
      {options.map((o, i) => (
        <Link
          key={o.text}
          href={o.href}
          scroll={false}
          prefetch={false}
          aria-current={i === index ? "true" : undefined}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            start(() => {
              setIndex(i);
              router.push(o.href, { scroll: false });
            });
          }}
          className="-mb-px flex min-h-11 items-center border-b-3 border-transparent font-semibold text-mute transition-colors hover:text-brand aria-[current=true]:border-brand aria-[current=true]:text-ink"
        >
          {o.text}
        </Link>
      ))}
    </nav>
  );
}

/** Wybór sezonu. */
export function SeasonSelect({ options, light }: { options: Option[]; light?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [value, setValue] = useOptimistic(options.find((o) => o.active)?.href ?? "");
  return (
    <label data-pending={pending} className="relative flex shrink-0 items-center">
      <span className="sr-only">Sezon</span>
      <CalendarBlankIcon size={20} className={`pointer-events-none absolute left-3 ${light ? "text-brand" : "text-ice"}`} aria-hidden />
      <select
        value={value}
        onChange={(e) => {
          const href = e.target.value;
          start(() => {
            setValue(href);
            router.push(href, { scroll: false });
          });
        }}
        className={`min-h-11 cursor-pointer appearance-none rounded-md border pr-9 pl-10 text-base font-semibold ${light ? "border-[#9fb2c8] bg-white text-ink hover:border-brand" : "border-white/35 bg-night text-white hover:border-white focus-visible:outline-ice"}`}
      >
        {options.map((o) => (
          <option key={o.href} value={o.href}>
            {o.text}
          </option>
        ))}
      </select>
      <CaretDownIcon size={16} weight="bold" className="pointer-events-none absolute right-3" aria-hidden />
    </label>
  );
}
