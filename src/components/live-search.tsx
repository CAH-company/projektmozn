"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { SearchForm } from "./ui";

/** Wyniki pojawiają się w trakcie pisania; bez JavaScriptu działa zwykły formularz. */
export function LiveSearch({ value }: { value: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div
      data-pending={pending}
      onSubmit={() => clearTimeout(timer.current)}
      onInput={(e) => {
        const text = (e.target as HTMLInputElement).value.trim();
        clearTimeout(timer.current);
        timer.current = setTimeout(() => start(() => router.replace(text ? `/szukaj?q=${encodeURIComponent(text)}` : "/szukaj", { scroll: false })), 250);
      }}
    >
      <SearchForm value={value} autoFocus={!value} />
    </div>
  );
}
