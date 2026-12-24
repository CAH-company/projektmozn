import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { eventName, longDate, seasonLabel } from "@/lib/format";
import { requireAdmin } from "@/lib/server/auth";
import { getEvents, getSeasons } from "@/lib/server/queries";
import { logout, setFinished, upload } from "./actions";

export const metadata: Metadata = { title: "Panel" };

export default async function Admin() {
  const admin = await requireAdmin();
  const seasons = await getSeasons();
  const current = seasons[0];
  const events = current ? await getEvents(current.year) : [];
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Panel administratora</h1>
        <form action={logout} className="flex items-center gap-3 text-sm text-mute">
          {admin}
          <button className="min-h-11 cursor-pointer text-brand underline underline-offset-2">Wyloguj</button>
        </form>
      </div>

      <section className="card space-y-3 p-4">
        <h2 className="text-2xl font-bold">Dodaj wyniki</h2>
        <p className="text-mute">
          Wybierz pliki PDF jednej edycji, na przykład osobno grupy 1–4, 5–6 i 7–12. Zanim cokolwiek się opublikuje, zobaczysz podgląd.
        </p>
        <ActionForm action={upload} submit="Wczytaj i pokaż podgląd" pending="Wczytywanie…" maxBytes={4 * 1024 * 1024} className="space-y-3">
          <label className="block">
            <span className="mb-1 block font-medium">Pliki PDF</span>
            <input name="pliki" type="file" accept="application/pdf,.pdf" multiple required className="field" />
          </label>
        </ActionForm>
      </section>

      {current && (
        <section className="space-y-3">
          <h2 className="text-2xl font-bold">Zawody {seasonLabel(current.year)}</h2>
          <ul className="card divide-y divide-line">
            {events.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-4 py-2">
                <span>
                  <span className="font-semibold">
                    {eventName(e)}, {e.place}
                  </span>
                  <span className="block text-sm text-mute">{longDate(e.date)}</span>
                </span>
                <Link href={`/admin/zawody/${e.id}`} className="flex min-h-11 items-center text-brand underline underline-offset-2">
                  Popraw
                </Link>
              </li>
            ))}
          </ul>
          <form action={setFinished} className="flex flex-wrap items-center gap-3">
            <input type="hidden" name="season" value={current.year} />
            <input type="hidden" name="finished" value={String(!current.finished)} />
            <p className="max-w-prose flex-1 basis-64 text-sm text-mute">
              {current.finished
                ? "Sezon jest zakończony: liczba zaliczanych startów zależy od rozegranych edycji."
                : "Sezon trwa: obowiązuje limit startów z pełnego kalendarza. Po ostatnich zawodach oznacz sezon jako zakończony."}
            </p>
            <button className="btn">{current.finished ? "Wznów sezon" : "Zakończ sezon"}</button>
          </form>
        </section>
      )}
    </div>
  );
}
