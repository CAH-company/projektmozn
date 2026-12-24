import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { DisciplineFields } from "@/components/discipline-fields";
import { eventName, seasonLabel } from "@/lib/format";
import { requireAdmin } from "@/lib/server/auth";
import { getEvent, getRaces } from "@/lib/server/queries";
import { deleteEvent, updateEvent } from "../../actions";

export const metadata: Metadata = { title: "Popraw zawody" };

export default async function EditEvent({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  const event = Number.isSafeInteger(id) && id > 0 && id < 2 ** 31 ? await getEvent(id) : null;
  if (!event) notFound();
  const races = await getRaces(event.id);
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">
          {eventName(event)}, sezon {seasonLabel(event.season)}
        </h1>
        <Link href="/admin" className="text-brand underline underline-offset-2">
          Wróć do panelu
        </Link>
      </div>
      <ActionForm action={updateEvent} submit="Zapisz i przelicz rankingi" pending="Zapisywanie…" className="space-y-4">
        <input type="hidden" name="id" value={event.id} />
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            <span className="mb-1 block font-medium">Data</span>
            <input name="date" type="date" defaultValue={event.date} required className="field" />
          </label>
          <label>
            <span className="mb-1 block font-medium">Miejsce</span>
            <input name="place" defaultValue={event.place} required maxLength={100} className="field" />
          </label>
        </div>
        <DisciplineFields races={races.map((r) => ({ group: r.group_no, discipline: r.discipline }))} />
      </ActionForm>
      <section className="border-t border-line pt-6">
        <h2 className="mb-2 text-xl font-bold">Usuń zawody</h2>
        <ActionForm action={deleteEvent} submit="Usuń zawody" pending="Usuwanie…" danger className="space-y-3">
          <input type="hidden" name="id" value={event.id} />
          <label className="flex min-h-11 items-center gap-2.5">
            <input type="checkbox" name="confirm" className="size-5 shrink-0 accent-brand" />
            Usuń wszystkie wyniki tej edycji i przelicz rankingi
          </label>
        </ActionForm>
      </section>
    </div>
  );
}
