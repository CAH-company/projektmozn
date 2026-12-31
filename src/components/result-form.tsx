import { saveResultAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/admin-fields";
import { time } from "@/lib/format";
import { groupYears, isGirls } from "@/lib/league/rules";
import { getAllClubs, getAthleteNames, type EditableResult } from "@/lib/server/queries";

const shown = (t: number | null | undefined) => (t == null ? "" : time(t));

/** Formularz jednego wyniku: poprawianie istniejącego albo dopisanie nowego. */
export async function ResultForm({ season, group, raceId, result, byTime, timed }: {
  season: number;
  group: number;
  raceId: number;
  result?: EditableResult;
  /** miejsca w grupie zgadzają się teraz z czasami */
  byTime: boolean;
  /** wyścig ma czasy (nie drabinka i nie wyniki z rankingu) */
  timed: boolean;
}) {
  const [clubs, names] = await Promise.all([getAllClubs(), getAthleteNames(isGirls(group), ...groupYears(season, group))]);
  return (
    <ActionForm action={saveResultAction} submit="Zapisz i przelicz rankingi" pending="Zapisywanie…" className="space-y-6">
      {result ? <input type="hidden" name="id" value={result.id} /> : <input type="hidden" name="race" value={raceId} />}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
        <Field label="Nazwisko i imię">
          <input name="name" list="zawodnicy" defaultValue={result?.athlete} required maxLength={100} autoComplete="off" className="field" />
        </Field>
        <Field label="Rocznik">
          <input name="year" type="number" min={1990} max={season} defaultValue={result?.birth_year} required className="field" />
        </Field>
        <datalist id="zawodnicy">
          {names.map((n) => (
            <option key={`${n.name}${n.birth_year}`} value={n.name}>
              {n.birth_year}
            </option>
          ))}
        </datalist>
        <label className="flex min-h-11 items-center gap-2.5 sm:col-span-2">
          <input type="checkbox" name="new" className="size-5 shrink-0 accent-brand" />
          To nowy zawodnik, nie ma go jeszcze w bazie
        </label>
        <Field label="Klub">
          <select name="club" defaultValue={result?.club_id ?? ""} className="field">
            <option value="">bez klubu</option>
            {clubs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Numer startowy">
          <input name="bib" type="number" min={1} max={9999} defaultValue={result?.bib ?? ""} className="field" />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Status" className="sm:col-span-3">
          <select name="status" defaultValue={result?.status ?? "OK"} className="field">
            <option value="OK">Ukończył(a)</option>
            <option value="DNF">Nie ukończył(a), DNF</option>
            <option value="DSQ">Dyskwalifikacja, DSQ</option>
            <option value="DNS">Brak startu, DNS</option>
          </select>
        </Field>
        <Field label="1. przejazd">
          <input name="run1" defaultValue={shown(result?.run1)} placeholder="38,35" className="field" />
        </Field>
        <Field label="2. przejazd">
          <input name="run2" defaultValue={shown(result?.run2)} placeholder="39,10" className="field" />
        </Field>
        <Field label="Czas łączny">
          <input name="total" defaultValue={shown(result?.total)} placeholder="1:17,45" className="field" />
        </Field>
        <p className="text-sm text-mute sm:col-span-3">
          Czas wpisuj jak 38,35 albo 1:17,45. Po zmianie przejazdu czas łączny policzy się sam.
        </p>
        <Field label="Uwagi" className="sm:col-span-3">
          <input name="note" defaultValue={result?.note ?? ""} maxLength={100} placeholder="np. bramka 12" className="field" />
        </Field>
      </div>

      <div className="card space-y-3 px-4 py-3">
        {timed && (
          <label className="flex min-h-11 items-center gap-2.5">
            <input type="checkbox" name="rerank" defaultChecked={byTime} className="size-5 shrink-0 accent-brand" />
            Przelicz miejsca i punkty całej grupy według czasów
          </label>
        )}
        {timed && !byTime && <p className="text-sm">Miejsca w tej grupie nie zgadzają się teraz z czasami. Przeliczenie może zmienić także inne osoby.</p>}
        <Field label={timed ? "Miejsce (gdy nie przeliczasz według czasów)" : "Miejsce"} className="block">
          <input name="place" type="number" min={1} max={500} defaultValue={result?.place ?? ""} className="field sm:max-w-40" />
        </Field>
        {!timed && <p className="text-sm text-mute">Ta grupa nie ma czasów, więc zmieni się tylko miejsce tej osoby. Pozostałe popraw osobno.</p>}
      </div>
    </ActionForm>
  );
}
