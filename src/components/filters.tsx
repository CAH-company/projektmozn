"use client";

import { CaretDownIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import type { Option } from "@/lib/filters";
import { TAB } from "./tab";

/** Zaznaczenie zmienia się od razu, wyniki dochodzą po chwili. */
function useNav(options: Option[]) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [index, setIndex] = useOptimistic(options.findIndex((o) => o.active));
  const go = (i: number) =>
    start(() => {
      setIndex(i);
      router.push(options[i].href, { scroll: false });
    });
  return { pending, index, go };
}

/** Zakładki: jeden wygląd wszystkich filtrów na stronie. `fill` rozkłada je równo na całą szerokość. */
export function Tabs({ label, options, fill }: { label: string; options: Option[]; fill?: boolean }) {
  const { pending, index, go } = useNav(options);
  return (
    <nav
      aria-label={label}
      data-pending={pending}
      className={fill ? "grid" : `flex gap-x-3.5 sm:gap-x-6 ${options.length > 3 ? "max-sm:[font-stretch:85%]" : ""}`}
      style={fill ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined}
    >
      {options.map((o, i) => {
        const text = (
          <>
            <span className={fill && o.text.length > 6 ? "max-md:text-[0.8125rem] max-md:[font-stretch:85%]" : ""}>{o.text}</span>
            {o.sub && <span className="text-xs font-medium">{o.sub}</span>}
          </>
        );
        const cls = `${TAB} ${o.sub ? "min-h-14" : "min-h-12"}`;
        return o.disabled ? (
          <span key={o.text} aria-disabled className={`${cls} pointer-events-none opacity-45`}>
            {text}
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
              go(i);
            }}
            className={cls}
          >
            {text}
          </Link>
        );
      })}
    </nav>
  );
}

export function SeasonSelect({ options }: { options: Option[] }) {
  const { pending, index, go } = useNav(options);
  return (
    <label data-pending={pending} className="relative flex shrink-0 items-center border-r border-line pr-3.5 sm:pr-6">
      <span className="mr-2 text-mute max-sm:sr-only">Sezon</span>
      <select
        value={index}
        onChange={(e) => go(Number(e.target.value))}
        className="min-h-12 cursor-pointer appearance-none bg-transparent pr-5 font-bold text-ink hover:text-brand max-sm:text-[0.9375rem]"
      >
        {options.map((o, i) => (
          <option key={o.href} value={i}>
            {o.text}
          </option>
        ))}
      </select>
      <CaretDownIcon size={14} weight="bold" className="pointer-events-none absolute right-3.5 text-brand sm:right-6" aria-hidden />
    </label>
  );
}
