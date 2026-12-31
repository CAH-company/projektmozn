import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Back } from "@/components/admin-fields";
import { ResultForm } from "@/components/result-form";
import { eventName } from "@/lib/format";
import { groupName } from "@/lib/league/rules";
import { requireAdmin } from "@/lib/server/auth";
import { rankedByTime } from "@/lib/server/edit";
import { getEditableResult, getEditableResults } from "@/lib/server/queries";
import { removeResult } from "../../actions";
import { loadRace } from "../../zawody/[id]/[grupa]/load";

export const metadata: Metadata = { title: "Popraw wynik" };

export default async function EditResult({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  const result = Number.isSafeInteger(id) && id > 0 && id < 2 ** 31 ? await getEditableResult(id) : null;
  if (!result) notFound();
  const { event, race } = await loadRace({ id: String(result.event_id), grupa: String(result.group_no) });
  const rows = await getEditableResults(race.id);
  return (
    <div className="space-y-8">
      <div>
        <Back href={`/admin/zawody/${event.id}/${race.group_no}`}>Wróć do wyników grupy</Back>
        <h1 className="text-3xl font-bold">Popraw wynik</h1>
        <p className="text-mute">
          {result.athlete}. {eventName(event)}, {event.place}. {groupName(race.group_no)}.
        </p>
      </div>
      <ResultForm
        season={event.season}
        group={race.group_no}
        raceId={race.id}
        result={result}
        byTime={rankedByTime(rows)}
        timed={race.discipline !== "PSL" && !race.from_ranking}
      />
      <section className="border-t border-line pt-6">
        <h2 className="mb-2 text-xl font-bold">Usuń wynik</h2>
        <ActionForm action={removeResult} submit="Usuń wynik" pending="Usuwanie…" danger className="space-y-3">
          <input type="hidden" name="id" value={result.id} />
          <label className="flex min-h-11 items-center gap-2.5">
            <input type="checkbox" name="confirm" className="size-5 shrink-0 accent-brand" />
            Usuń ten wynik i przelicz rankingi. Tego nie da się cofnąć.
          </label>
        </ActionForm>
      </section>
    </div>
  );
}
