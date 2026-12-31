"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

const KEY = "powitanie";

/** Okno przy pierwszej wizycie na stronie głównej. Zamknięte w dowolny sposób nie wraca na tym urządzeniu. */
export function Welcome() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try {
      if (localStorage.getItem(KEY)) return;
    } catch {
      return; // Bez pamięci przeglądarki okno wracałoby przy każdej wizycie.
    }
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  const seen = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
  };
  return (
    <dialog
      ref={ref}
      onClose={seen}
      aria-labelledby="powitanie"
      className="m-auto w-full max-w-[28.75rem] rounded-xl bg-white p-5 text-ink backdrop:bg-night/60 max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none max-sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
    >
      <div className="flex flex-col gap-3">
        <h2 id="powitanie" className="text-2xl">
          Pierwszy raz tutaj?
        </h2>
        <p className="mb-1.5">Pokażemy, gdzie znaleźć zawodnika, wyniki zawodów i ranking oraz jak je czytać.</p>
        <Link href="/jak-korzystac" onClick={seen} className="btn min-h-13">
          Jestem rodzicem
        </Link>
        <Link href="/jak-korzystac?dla=trener" onClick={seen} className="btn min-h-13">
          Jestem trenerem
        </Link>
        <button
          type="button"
          onClick={() => ref.current?.close()}
          className="min-h-13 cursor-pointer rounded-md border border-[#9fb2c8] font-semibold hover:border-brand hover:text-brand"
        >
          Przejdź do wyników
        </button>
        <p className="text-sm text-mute">
          Do instrukcji wrócisz w każdej chwili przez <span className="md:hidden">„Pomoc” na dolnym pasku</span>
          <span className="max-md:hidden">„Jak korzystać” na górnym pasku</span>.
        </p>
      </div>
    </dialog>
  );
}
