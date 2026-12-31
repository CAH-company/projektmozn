import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Back, EventFields, UploadForm } from "@/components/admin-fields";
import { DisciplineFields } from "@/components/discipline-fields";
import { eventName, plural, seasonLabel } from "@/lib/format";
import { DISCIPLINES, groupName, groupRanges, GROUPS } from "@/lib/league/rules";
import type { SearchParams } from "@/lib/params";
import { requireAdmin } from "@/lib/server/auth";
import { getEvent, getRaces, type RaceRow } from "@/lib/server/queries";
import { deleteEvent, editEvent } from "../../actions";

export const metadata: Metadata = { title: "Edycja zawodów" };

/** Grupy z jednego pliku; w imporcie historii bez pliku łączy je wspólna trasa. */
function byFile(races: RaceRow[]) {
  const out = new Map<string, RaceRow[]>();
  for (const r of races) {
    const key = r.upload_id ? `plik ${r.upload_id}` : JSON.stringify([r.source_url, r.courses]);
    out.set(key, [...(out.get(key) ?? []), r]);
  }
  return [...out.values()];
}

export default async function EditEvent({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  await requireAdmin();
  const id = Number((await params).id);
  const event = Number.isSafeInteger(id) && id > 0 && id < 2 ** 31 ? await getEvent(id) : null;
  if (!event) notFound();
  const saved = (await searchParams).zapisano;
  const races = await getRaces(event.id);
  const missing = GROUPS.filter((g) => !races.some((r) => r.group_no === g));
  return (
    <div className="space-y-10">
      <div>
        <Back href={`/admin?sezon=${event.season}`}>Wróć do panelu</Back>
        <h1 className="text-3xl font-bold">
          {eventName(event)}, {event.place}
        </h1>
        <p className="text-mute">Sezon {seasonLabel(event.season)}</p>
        {saved && (
          <p role="status" className="mt-3 rounded-lg border border-brand bg-[#dcebfd] px-3 py-2">
            Zapisano. Rankingi są przeliczone.
          </p>
        )}
        {races.length > 0 && <Back href={`/zawody/${event.id}`}>Zobacz na stronie</Back>}
      </div>

      <section className="space-y-3">
        <h2 className="text-2xl font-bold">Wyniki</h2>
        {races.length > 0 ? (
          <>
            <p className="text-mute">Wejdź w grupę, aby poprawić, dopisać albo usunąć wynik.</p>
            <ul className="divide-y divide-line border-y border-line">
              {races.map((r) => (
                <li key={r.id}>
                  <Link href={`/admin/zawody/${event.id}/${r.group_no}`} className="group flex min-h-14 items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="font-semibold group-hover:text-brand">
                        {r.group_no}. {groupName(r.group_no)}
                      </span>
                      <span className="block text-sm break-words text-mute">
                        {DISCIPLINES[r.discipline]}, {plural(r.results, "wynik", "wyniki", "wyników")}
                        {r.filename && `, ${r.filename}`}
                      </span>
                    </span>
                    <span className="shrink-0 text-brand underline underline-offset-2">Popraw wyniki</span>
                  </Link>
                </li>
              ))}
            </ul>
            {missing.length > 0 && <p className="text-sm text-mute">Bez wyników: grupy {groupRanges(missing)}.</p>}
          </>
        ) : (
          <p className="text-mute">Te zawody nie mają jeszcze wyników, dlatego nie widać ich na stronie. Dodaj pliki poniżej.</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-bold">Dodaj pliki do tych zawodów</h2>
        <p className="text-mute">Możesz wgrać wszystkie naraz albo po jednym. Grupy, których nie ma w pliku, zostają bez zmian.</p>
        <UploadForm eventId={event.id} />
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-bold">Dane zawodów</h2>
        <ActionForm action={editEvent} submit="Zapisz i przelicz rankingi" pending="Zapisywanie…" className="space-y-6">
          <input type="hidden" name="id" value={event.id} />
          <EventFields event={event} />
          {races.length > 0 && (
            <DisciplineFields
              key={races.map((r) => `${r.group_no}${r.discipline}`).join()}
              files={byFile(races).map((f) => ({
                title: f[0].filename ?? "Wyniki z importu historii",
                races: f.map((r) => ({ group: r.group_no, discipline: r.discipline })),
              }))}
            />
          )}
        </ActionForm>
      </section>

      <section className="border-t border-line pt-6">
        <h2 className="mb-2 text-xl font-bold">Usuń zawody</h2>
        <ActionForm action={deleteEvent} submit="Usuń zawody" pending="Usuwanie…" danger className="space-y-3">
          <input type="hidden" name="id" value={event.id} />
          <label className="flex min-h-11 items-center gap-2.5">
            <input type="checkbox" name="confirm" className="size-5 shrink-0 accent-brand" />
            Usuń te zawody ze wszystkimi wynikami i przelicz rankingi. Tego nie da się cofnąć.
          </label>
        </ActionForm>
      </section>
    </div>
  );
}
