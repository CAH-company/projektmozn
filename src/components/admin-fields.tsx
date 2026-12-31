import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { upload } from "@/app/admin/actions";
import type { EventKind } from "@/lib/server/queries";

export const Back = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="inline-flex min-h-11 items-center text-brand underline underline-offset-2">
    {children}
  </Link>
);

export function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={className}>
      <span className="mb-1 block font-medium">{label}</span>
      {children}
    </label>
  );
}

export function EventFields({ event }: { event: { kind: EventKind; no: number; date: string; season?: number; place: string } }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Rodzaj">
        <select name="kind" defaultValue={event.kind} className="field">
          <option value="liga">Edycja Ligi MOZN</option>
          <option value="ofla">OFLA (bez punktów)</option>
        </select>
      </Field>
      <Field label="Numer edycji">
        <input name="no" type="number" min={1} max={30} defaultValue={event.no} required className="field" />
      </Field>
      <Field label="Data">
        <input name="date" type="date" defaultValue={event.date} required className="field" />
      </Field>
      <Field label="Sezon (rok zakończenia)">
        <input name="season" type="number" min={2000} max={2100} defaultValue={event.season} required className="field" />
      </Field>
      <Field label="Miejsce" className="sm:col-span-2">
        <input name="place" defaultValue={event.place} required maxLength={100} className="field" />
      </Field>
    </div>
  );
}

/** Wgrywanie jednego lub kilku PDF-ów; z `eventId` trafiają do wybranych zawodów. */
export function UploadForm({ eventId }: { eventId?: number }) {
  return (
    <ActionForm action={upload} submit="Wczytaj i pokaż podgląd" pending="Wczytywanie…" maxBytes={4 * 1024 * 1024} className="space-y-3">
      {eventId && <input type="hidden" name="event" value={eventId} />}
      <Field label="Pliki PDF" className="block">
        <input name="pliki" type="file" accept="application/pdf,.pdf" multiple required className="field" />
      </Field>
    </ActionForm>
  );
}
