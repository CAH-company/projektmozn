import type { Metadata } from "next";
import { Back } from "@/components/admin-fields";
import { ResultForm } from "@/components/result-form";
import { eventName } from "@/lib/format";
import { groupName } from "@/lib/league/rules";
import { requireAdmin } from "@/lib/server/auth";
import { rankedByTime } from "@/lib/server/edit";
import { getEditableResults } from "@/lib/server/queries";
import { loadRace } from "../load";

export const metadata: Metadata = { title: "Dopisz wynik" };

export default async function NewResult({ params }: { params: Promise<{ id: string; grupa: string }> }) {
  await requireAdmin();
  const { event, race } = await loadRace(await params);
  const rows = await getEditableResults(race.id);
  return (
    <div className="space-y-6">
      <div>
        <Back href={`/admin/zawody/${event.id}/${race.group_no}`}>Wróć do wyników grupy</Back>
        <h1 className="text-3xl font-bold">Dopisz wynik</h1>
        <p className="text-mute">
          {eventName(event)}, {event.place}. {groupName(race.group_no)}.
        </p>
      </div>
      <ResultForm season={event.season} group={race.group_no} raceId={race.id} byTime={rankedByTime(rows)} timed={race.discipline !== "PSL" && !race.from_ranking} />
    </div>
  );
}
