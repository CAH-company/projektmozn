import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { DisciplineFields } from "@/components/discipline-fields";
import { Empty } from "@/components/ui";
import { plural, time } from "@/lib/format";
import { db } from "@/lib/db";
import { defaultDiscipline, groupName } from "@/lib/league/rules";
import type { SearchParams } from "@/lib/params";
import { requireAdmin } from "@/lib/server/auth";
import { preview, seasonOf } from "@/lib/server/import";
import { getEvents } from "@/lib/server/queries";
import { publishImport } from "../actions";

export const metadata: Metadata = { title: "Podgląd wyników" };

export default async function PreviewPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const ids = String((await searchParams).pliki ?? "").split(",").map(Number).filter((n) => Number.isSafeInteger(n) && n > 0 && n < 2 ** 31);
  const p = await preview(await db(), ids);
  const back = (
    <Link href="/admin" className="text-brand underline underline-offset-2">
      Wróć do panelu
    </Link>
  );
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
  const no = events.find((e) => e.date === p.date)?.no ?? Math.max(0, ...events.map((e) => e.no)) + 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Podgląd wyników</h1>
        {back}
      </div>

      {p.warnings.length > 0 && (
        <section className="rounded-xl border border-coral bg-coral/15 p-4">
          <h2 className="font-bold">Sprawdź przed publikacją</h2>
          <ul className="ml-5 list-disc">
            {p.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </section>
      )}

      <ActionForm action={publishImport} submit="Opublikuj i przelicz rankingi" pending="Publikowanie…" className="space-y-8">
        <input type="hidden" name="uploads" value={ids.join(",")} />
        <section className="space-y-3">
          <h2 className="text-2xl font-bold">Zawody</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className="mb-1 block font-medium">Rodzaj</span>
              <select name="kind" className="field">
                <option value="liga">Edycja Ligi MOZN</option>
                <option value="ofla">OFLA (bez punktów)</option>
              </select>
            </label>
            <label>
              <span className="mb-1 block font-medium">Numer edycji</span>
              <input name="no" type="number" min={1} max={30} defaultValue={no} required className="field" />
            </label>
            <label>
              <span className="mb-1 block font-medium">Data</span>
              <input name="date" type="date" defaultValue={p.date ?? ""} required className="field" />
            </label>
            <label>
              <span className="mb-1 block font-medium">Sezon (rok zakończenia)</span>
              <input name="season" type="number" min={2000} max={2100} defaultValue={season} required className="field" />
            </label>
            <label className="sm:col-span-2">
              <span className="mb-1 block font-medium">Miejsce</span>
              <input name="place" defaultValue={p.place ?? ""} required maxLength={100} className="field" />
            </label>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-2xl font-bold">Konkurencja</h2>
          <p className="text-mute">
            Dwa przejazdy oznaczają slalom, jeden gigant. Jeśli slalom odbył się w jednym przejeździe, zaznacz go tutaj.
          </p>
          <DisciplineFields
            races={p.groups.map((g) => ({
              group: g.group,
              discipline: g.kind === "bracket" ? "PSL" : defaultDiscipline(g.group, g.runs),
              hint: `W pliku: ${plural(g.runs, "przejazd", "przejazdy", "przejazdów")}${g.gates ? `, ${plural(g.gates, "bramka", "bramki", "bramek")}` : ""}.`,
            }))}
          />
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
          Jeśli ta edycja ma już wyniki tych grup, zastąp je nowymi
        </label>
      </ActionForm>
    </div>
  );
}
