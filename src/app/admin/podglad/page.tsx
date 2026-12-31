import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { Back, EventFields } from "@/components/admin-fields";
import { DisciplineFields } from "@/components/discipline-fields";
import { Empty } from "@/components/ui";
import { eventName, longDate, plural, seasonLabel, time } from "@/lib/format";
import { db } from "@/lib/db";
import { defaultDiscipline, groupName, groupRanges, GROUPS } from "@/lib/league/rules";
import type { SearchParams } from "@/lib/params";
import { requireAdmin } from "@/lib/server/auth";
import { preview, seasonOf } from "@/lib/server/import";
import { getEvent, getEvents } from "@/lib/server/queries";
import { publishImport } from "../actions";

export const metadata: Metadata = { title: "Podgląd wyników" };

export default async function PreviewPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const ids = String(params.pliki ?? "").split(",").map(Number).filter((n) => Number.isSafeInteger(n) && n > 0 && n < 2 ** 31);
  const p = await preview(await db(), ids);
  const wanted = Number(params.zawody);
  const event = Number.isSafeInteger(wanted) && wanted > 0 && wanted < 2 ** 31 ? await getEvent(wanted) : null;
  const back = event ? <Back href={`/admin/zawody/${event.id}`}>Wróć do zawodów</Back> : <Back href="/admin">Wróć do panelu</Back>;
  if (!p.groups.length) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-bold">Podgląd wyników</h1>
        <Empty>Nie udało się odczytać wyników z tych plików. Sprawdź, czy to oficjalne wyniki, a nie lista startowa.</Empty>
        {back}
      </div>
    );
  }
  const season = seasonOf(p.date ?? new Date().toISOString());
  const events = (await getEvents(season)).filter((e) => e.kind === "liga");
  const sameDay = events.find((e) => e.date === p.date);
  const no = sameDay?.no ?? Math.max(0, ...events.map((e) => e.no)) + 1;
  const files = [...new Set(p.groups.map((g) => g.uploadId))].map((id) => p.groups.filter((g) => g.uploadId === id));
  const missing = GROUPS.filter((n) => !p.groups.some((g) => g.group === n));
  const warnings = [...p.warnings];
  if (event && p.date && p.date !== event.date) warnings.unshift(`Data w pliku (${longDate(p.date)}) jest inna niż data zawodów (${longDate(event.date)}).`);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Podgląd wyników</h1>
        {back}
      </div>

      {warnings.length > 0 && (
        <section className="rounded-xl border border-coral bg-coral/15 p-4">
          <h2 className="font-bold">Sprawdź przed publikacją</h2>
          <ul className="ml-5 list-disc">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </section>
      )}

      <ActionForm action={publishImport} submit="Opublikuj i przelicz rankingi" pending="Publikowanie…" className="space-y-8">
        <input type="hidden" name="uploads" value={ids.join(",")} />
        <section className="space-y-3">
          <h2 className="text-2xl font-bold">Zawody</h2>
          {event ? (
            <p>
              <input type="hidden" name="event" value={event.id} />
              Wyniki trafią do: <strong>{eventName(event)}, {event.place}</strong>, {longDate(event.date)}, sezon {seasonLabel(event.season)}.
            </p>
          ) : (
            <>
              {sameDay && <p>Tego dnia jest już {eventName(sameDay)}. Jeśli zostawisz jej numer, nowe grupy zostaną do niej dopisane.</p>}
              <EventFields event={{ kind: "liga", no, date: p.date ?? "", season, place: sameDay?.place ?? p.place ?? "" }} />
            </>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-2xl font-bold">Pliki i konkurencje</h2>
          <p className="text-mute">
            Dwa przejazdy oznaczają slalom, jeden gigant. Jeśli slalom odbył się w jednym przejeździe, zaznacz go tutaj.
          </p>
          <DisciplineFields
            files={files.map((f) => ({
              title: f[0].filename,
              hint: `${[...new Set(f.map((g) => g.runs))].map((n) => plural(n, "przejazd", "przejazdy", "przejazdów")).join(" lub ")}${f[0].gates ? `, ${plural(f[0].gates, "bramka", "bramki", "bramek")}` : ""}`,
              races: f.map((g) => ({ group: g.group, discipline: g.kind === "bracket" ? "PSL" : defaultDiscipline(g.group, g.runs) })),
            }))}
          />
          {missing.length > 0 && (
            <p className="text-sm text-mute">W tych plikach nie ma grup {groupRanges(missing)}. Możesz dodać je później kolejnym plikiem.</p>
          )}
        </section>

        {p.clubs.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-2xl font-bold">Nieznane kluby</h2>
            <p className="text-mute">Wskaż istniejący klub, jeśli to tylko inny zapis nazwy.</p>
            <ul className="card divide-y divide-line">
              {p.clubs.map((c) => (
                <li key={c.field} className="grid items-center gap-2 px-4 py-3 sm:grid-cols-2">
                  <label htmlFor={c.field} className="font-semibold">
                    {c.name}
                  </label>
                  <select id={c.field} name={c.field} defaultValue={c.suggested} className="field">
                    <option value="new">Nowy klub</option>
                    {c.candidates.map((x) => (
                      <option key={x.id} value={x.id}>
                        To jest: {x.name}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>
          </section>
        )}

        {p.athletes.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-2xl font-bold">Nowi zawodnicy ({p.athletes.length})</h2>
            <p className="text-mute">Nie ma ich jeszcze w bazie. Jeśli to literówka w nazwisku, wskaż właściwą osobę.</p>
            <ul className="card divide-y divide-line">
              {[...p.athletes]
                .sort((a, b) => Number(b.candidates.length > 0) - Number(a.candidates.length > 0))
                .map((a) => (
                  <li key={a.field} className="grid items-center gap-2 px-4 py-3 sm:grid-cols-2">
                    <label htmlFor={a.field}>
                      <span className="font-semibold">{a.name}</span>
                      <span className="block text-sm text-mute">
                        {groupName(a.group)}
                        {a.birthYear ? `, ${a.birthYear}` : ""}
                        {a.club ? `, ${a.club}` : ""}
                      </span>
                    </label>
                    {a.candidates.length || !a.birthYear ? (
                      <select id={a.field} name={a.field} defaultValue={a.suggested} required className="field">
                        {!a.suggested && <option value="">Wybierz zawodnika</option>}
                        {a.birthYear && <option value="new">Nowy zawodnik</option>}
                        {a.candidates.map((x) => (
                          <option key={x.id} value={x.id}>
                            To jest: {x.name}, {x.birthYear}, {x.club ?? "bez klubu"}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span id={a.field} className="text-mute">
                        Zostanie dodany jako nowy
                      </span>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        )}

        <section className="space-y-3">
          <h2 className="text-2xl font-bold">Odczytane wyniki</h2>
          <div className="card divide-y divide-line">
            {p.groups.map((g) => {
              const ok = g.results.filter((r) => r.place).sort((a, b) => a.place! - b.place!);
              return (
                <details key={g.group} className="px-4 py-2">
                  <summary className="min-h-11 cursor-pointer content-center font-semibold">
                    {groupName(g.group)}: {plural(ok.length, "sklasyfikowany", "sklasyfikowanych", "sklasyfikowanych")}
                  </summary>
                  <ol className="pb-2 text-sm">
                    {ok.map((r) => (
                      <li key={`${r.place}-${r.name}`} className="grid grid-cols-[2rem_1fr_auto] gap-2 py-1">
                        <span className="num">{r.place}</span>
                        <span>
                          {r.name} <span className="text-mute">{r.club}</span>
                        </span>
                        <span className="num">{time(r.total)}</span>
                      </li>
                    ))}
                  </ol>
                </details>
              );
            })}
          </div>
        </section>

        <label className="flex min-h-11 items-center gap-2.5">
          <input type="checkbox" name="replace" className="size-5 shrink-0 accent-brand" />
          Jeśli te zawody mają już wyniki tych grup, zastąp je nowymi (ręczne poprawki w tych grupach przepadną)
        </label>
      </ActionForm>
    </div>
  );
}
