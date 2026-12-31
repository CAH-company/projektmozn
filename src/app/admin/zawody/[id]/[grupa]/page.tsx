import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Back } from "@/components/admin-fields";
import { Place } from "@/components/ui";
import { eventName, time } from "@/lib/format";
import { DISCIPLINES, groupName } from "@/lib/league/rules";
import type { SearchParams } from "@/lib/params";
import { requireAdmin } from "@/lib/server/auth";
import { getEditableResults } from "@/lib/server/queries";
import { removeGroup } from "../../../actions";
import { loadRace } from "./load";

export const metadata: Metadata = { title: "Wyniki grupy" };

const STATUS = { OK: "", DNF: "nie ukończył(a)", DSQ: "dyskwalifikacja", DNS: "brak startu" };

export default async function EditGroup({ params, searchParams }: { params: Promise<{ id: string; grupa: string }>; searchParams: SearchParams }) {
  await requireAdmin();
  const { event, race } = await loadRace(await params);
  const rows = await getEditableResults(race.id);
  const saved = (await searchParams).zapisano;
  return (
    <div className="space-y-8">
      <div>
        <Back href={`/admin/zawody/${event.id}`}>
          Wróć do: {eventName(event)}, {event.place}
        </Back>
        <h1 className="text-3xl font-bold">{groupName(race.group_no)}</h1>
        <p className="text-mute">
          Grupa {race.group_no}, {DISCIPLINES[race.discipline].toLowerCase()}
        </p>
        {saved && (
          <p role="status" className="mt-3 rounded-lg border border-brand bg-[#dcebfd] px-3 py-2">
            Zapisano. Rankingi są przeliczone.
          </p>
        )}
      </div>
      <Link href={`/admin/zawody/${event.id}/${race.group_no}/nowy`} className="btn">
        Dopisz wynik
      </Link>
      <ul className="divide-y divide-line border-y border-line">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/admin/wynik/${r.id}`} className="group grid min-h-14 grid-cols-[2rem_minmax(0,1fr)_auto_auto] items-center gap-3 py-2">
              <Place n={r.place} />
              <span className="min-w-0">
                <span className="font-semibold group-hover:text-brand">{r.athlete}</span>
                <span className="block text-sm text-mute">
                  {r.birth_year}, {r.club ?? "bez klubu"}
                  {event.kind === "liga" && r.points > 0 && `, ${r.points} pkt`}
                </span>
              </span>
              <span className="num text-right">{r.status === "OK" ? r.total != null && time(r.total) : STATUS[r.status]}</span>
              <span className="text-brand underline underline-offset-2">Popraw</span>
            </Link>
          </li>
        ))}
      </ul>
      <section className="border-t border-line pt-6">
        <h2 className="mb-2 text-xl font-bold">Usuń wyniki tej grupy</h2>
        <ActionForm action={removeGroup} submit="Usuń wyniki grupy" pending="Usuwanie…" danger className="space-y-3">
          <input type="hidden" name="event" value={event.id} />
          <input type="hidden" name="group" value={race.group_no} />
          <label className="flex min-h-11 items-center gap-2.5">
            <input type="checkbox" name="confirm" className="size-5 shrink-0 accent-brand" />
            Usuń wszystkie wyniki tej grupy, na przykład po wgraniu złego pliku. Tego nie da się cofnąć.
          </label>
        </ActionForm>
      </section>
    </div>
  );
}
