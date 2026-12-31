import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { EventFields, UploadForm } from "@/components/admin-fields";
import { SeasonSelect } from "@/components/filters";
import { eventName, longDate, plural, seasonLabel } from "@/lib/format";
import { pickNumber, type SearchParams } from "@/lib/params";
import { requireAdmin } from "@/lib/server/auth";
import { seasonOf } from "@/lib/server/import";
import { getAllSeasons, getEvents } from "@/lib/server/queries";
import { addEvent, logout, setFinished } from "./actions";

export const metadata: Metadata = { title: "Panel" };

export default async function Admin({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin();
  const { sezon } = await searchParams;
  const seasons = await getAllSeasons();
  const year = pickNumber(sezon, seasons.map((s) => s.year), seasons[0]?.year);
  const current = seasons.find((s) => s.year === year);
  const events = current ? await getEvents(current.year) : [];
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(new Date());
  const season = seasonOf(today);
  const numbers = (season === year ? events : await getEvents(season)).filter((e) => e.kind === "liga").map((e) => e.no);
  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Panel administratora</h1>
        <form action={logout} className="flex items-center gap-3 text-sm text-mute">
          {admin}
          <button className="min-h-11 cursor-pointer text-brand underline underline-offset-2">Wyloguj</button>
        </form>
      </div>

      <section className="space-y-3">
        <h2 className="text-2xl font-bold">Dodaj zawody</h2>
        <p className="text-mute">
          Wybierz wszystkie pliki PDF tych zawodów. Podział na grupy może być dowolny, na przykład 1–4 i 5–12. Zanim cokolwiek się
          opublikuje, zobaczysz podgląd.
        </p>
        <UploadForm />
        <details className="border-t border-line pt-2">
          <summary className="min-h-11 cursor-pointer content-center font-semibold text-brand">Nie masz jeszcze plików? Dodaj same zawody</summary>
          <p className="mt-1 mb-3 text-mute">Pliki dołożysz później. Do tego czasu zawody widać tylko w panelu.</p>
          <ActionForm action={addEvent} submit="Dodaj zawody" pending="Dodawanie…" className="space-y-4">
            <EventFields event={{ kind: "liga", no: Math.min(30, Math.max(0, ...numbers) + 1), date: today, season, place: "" }} />
          </ActionForm>
        </details>
      </section>

      {current && (
        <section className="space-y-3">
          <h2 className="text-2xl font-bold">Zawody {seasonLabel(current.year)}</h2>
          <div className="max-w-sm">
            <SeasonSelect options={seasons.map((s) => ({ text: seasonLabel(s.year), href: `/admin?sezon=${s.year}`, active: s.year === year }))} />
          </div>
          {events.length ? (
            <ul className="results divide-y divide-line border-y border-line">
              {events.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="font-semibold">
                      {eventName(e)}, {e.place}
                    </span>
                    <span className="block text-sm text-mute">
                      {longDate(e.date)}, {e.disciplines.length ? plural(e.starters, "startujący", "startujących", "startujących") : "brak wyników"}
                    </span>
                  </span>
                  <Link
                    href={`/admin/zawody/${e.id}`}
                    aria-label={`Edytuj: ${eventName(e)}, ${e.place}`}
                    className="flex min-h-11 shrink-0 items-center text-brand underline underline-offset-2"
                  >
                    Edytuj
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-mute">W tym sezonie nie ma jeszcze zawodów.</p>
          )}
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
