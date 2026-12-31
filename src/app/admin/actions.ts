"use server";

import { redirect } from "next/navigation";
import { db, query } from "@/lib/db";
import { parseTimeInput } from "@/lib/format";
import { disciplineFor, GROUPS } from "@/lib/league/rules";
import type { Discipline, Status } from "@/lib/league/types";
import { localAdmin, requireAdmin, supabase } from "@/lib/server/auth";
import { createEvent, deleteRace, deleteResult, saveResult, updateEvent, type EventFields } from "@/lib/server/edit";
import { ImportError, publish } from "@/lib/server/import";
import { recomputeSeason } from "@/lib/server/recompute";

export type FormState = { error: string } | null;

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

const id = (form: FormData, name: string) => {
  const n = Number(form.get(name));
  return Number.isSafeInteger(n) && n > 0 && n < 2 ** 31 ? n : 0;
};

function disciplines(form: FormData) {
  const out: Partial<Record<number, Discipline>> = {};
  for (const g of GROUPS) {
    const v = form.get(`d:${g}`);
    if (v === "gs" || v === "sl") out[g] = disciplineFor(g, v);
  }
  return out;
}

function eventFields(form: FormData): EventFields | { error: string } {
  const season = Number(text(form, "season"));
  const no = Number(text(form, "no"));
  const date = text(form, "date");
  const place = text(form, "place").slice(0, 100);
  if (!Number.isInteger(season) || season < 2000 || season > 2100) return { error: "Podaj sezon, np. 2027." };
  if (!Number.isInteger(no) || no < 1 || no > 30) return { error: "Podaj numer edycji od 1 do 30." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return { error: "Podaj datę zawodów." };
  if (!place) return { error: "Podaj miejsce zawodów." };
  return { season, no, date, place, kind: form.get("kind") === "ofla" ? "ofla" : "liga" };
}

/** Wykonuje zapis; błąd dla admina zwraca jako tekst, nieoczekiwany trafia do logów. */
async function attempt<T>(run: () => Promise<T>): Promise<{ value: T } | { error: string }> {
  try {
    return { value: await run() };
  } catch (e) {
    if (e instanceof ImportError) return { error: e.message };
    console.error(e);
    return { error: "Nie udało się zapisać. Nic nie zostało zmienione, spróbuj ponownie." };
  }
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  if (localAdmin) redirect("/admin");
  const client = await supabase();
  const { error } = await client.auth.signInWithPassword({ email: text(form, "email"), password: String(form.get("password") ?? "") });
  if (error) {
    return { error: error.status === 429 ? "Za dużo prób. Odczekaj kilka minut." : "Nieprawidłowy e-mail lub hasło." };
  }
  const { data } = await client.auth.getUser();
  const rows = await query("select 1 from admins where lower(email) = lower($1)", [data.user?.email ?? ""]);
  if (!rows.length) {
    await client.auth.signOut();
    return { error: "To konto nie ma dostępu do panelu." };
  }
  redirect("/admin");
}

export async function logout() {
  if (!localAdmin) await (await supabase()).auth.signOut();
  redirect("/");
}

export async function upload(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const files = form.getAll("pliki").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { error: "Wybierz co najmniej jeden plik PDF." };
  const loaded = await Promise.all(files.map(async (f) => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) })));
  const wrong = loaded.find((f) => new TextDecoder("latin1").decode(f.data.subarray(0, 1024)).indexOf("%PDF-") < 0);
  if (wrong) return { error: `${wrong.name} nie jest plikiem PDF.` };
  const ids: number[] = [];
  for (const f of loaded) {
    const [row] = await query<{ id: number }>(
      "insert into uploads (filename, data, created_by) values ($1, $2, $3) returning id",
      [f.name.slice(0, 200), f.data, admin],
    );
    ids.push(row.id);
  }
  const event = id(form, "event");
  redirect(`/admin/podglad?pliki=${ids.join(",")}${event ? `&zawody=${event}` : ""}`);
}

export async function publishImport(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const uploadIds = text(form, "uploads").split(",").map(Number).filter((n) => Number.isSafeInteger(n) && n > 0);
  const eventId = id(form, "event");
  // Przy zawodach wybranych wcześniej sezon, numer, datę i miejsce bierze publish() z bazy.
  const fields = eventId ? { season: 0, no: 0, date: "", place: "", kind: "liga" as const } : eventFields(form);
  if ("error" in fields) return fields;
  const choices: Record<string, string> = {};
  for (const [k, v] of form) if ((k.startsWith("a:") || k.startsWith("c:")) && typeof v === "string") choices[k] = v;

  const saved = await attempt(async () =>
    publish(await db(), { ...fields, uploadIds, choices, eventId: eventId || undefined, disciplines: disciplines(form), replace: form.get("replace") === "on" }),
  );
  if ("error" in saved) return saved;
  redirect(`/admin/zawody/${saved.value}?zapisano=1`);
}

export async function addEvent(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const fields = eventFields(form);
  if ("error" in fields) return fields;
  const saved = await attempt(async () => createEvent(await db(), fields));
  if ("error" in saved) return saved;
  redirect(`/admin/zawody/${saved.value}`);
}

export async function editEvent(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const event = id(form, "id");
  const fields = eventFields(form);
  if ("error" in fields) return fields;
  const saved = await attempt(async () => updateEvent(await db(), event, fields, disciplines(form)));
  if ("error" in saved) return saved;
  redirect(`/admin/zawody/${event}?zapisano=1`);
}

export async function removeGroup(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  if (form.get("confirm") !== "on") return { error: "Zaznacz potwierdzenie, aby usunąć wyniki grupy." };
  const event = id(form, "event");
  const saved = await attempt(async () => deleteRace(await db(), event, id(form, "group")));
  if ("error" in saved) return saved;
  redirect(`/admin/zawody/${event}?zapisano=1`);
}

const STATUSES: Status[] = ["OK", "DNF", "DSQ", "DNS"];

export async function saveResultAction(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const status = STATUSES.find((s) => s === form.get("status"));
  const name = text(form, "name").replace(/\s+/g, " ").slice(0, 100);
  const birthYear = Number(text(form, "year"));
  if (!status) return { error: "Wybierz status." };
  if (!/\p{L}+ .*\p{L}/u.test(name)) return { error: "Podaj nazwisko i imię." };
  if (!Number.isInteger(birthYear) || birthYear < 1990 || birthYear > 2100) return { error: "Podaj rocznik, np. 2013." };
  const run1 = parseTimeInput(text(form, "run1"));
  const run2 = parseTimeInput(text(form, "run2"));
  const total = parseTimeInput(text(form, "total"));
  if (run1 === undefined || run2 === undefined || total === undefined) return { error: "Czas wpisz jak 38,35 albo 1:17,45." };
  if (run2 != null && run1 == null) return { error: "Podaj też czas 1. przejazdu." };
  const result = id(form, "id");
  const saved = await attempt(async () =>
    saveResult(await db(), result ? { id: result } : { raceId: id(form, "race") }, {
      name, birthYear, status, run1, run2, total,
      isNew: form.get("new") === "on",
      clubId: id(form, "club") || null,
      bib: id(form, "bib") || null,
      place: id(form, "place") || null,
      note: text(form, "note").slice(0, 100) || null,
      rerank: form.get("rerank") === "on",
    }),
  );
  if ("error" in saved) return saved;
  redirect(`/admin/zawody/${saved.value.eventId}/${saved.value.group}?zapisano=1`);
}

export async function removeResult(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  if (form.get("confirm") !== "on") return { error: "Zaznacz potwierdzenie, aby usunąć wynik." };
  const saved = await attempt(async () => deleteResult(await db(), id(form, "id")));
  if ("error" in saved) return saved;
  redirect(`/admin/zawody/${saved.value.eventId}/${saved.value.group}?zapisano=1`);
}

export async function deleteEvent(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  if (form.get("confirm") !== "on") return { error: "Zaznacz potwierdzenie, aby usunąć zawody." };
  await (await db()).tx(async (t) => {
    const [event] = await t.query<{ season: number }>("delete from events where id = $1::int returning season", [id(form, "id")]);
    if (event) await recomputeSeason(t, event.season);
  });
  redirect("/admin");
}

export async function setFinished(form: FormData) {
  await requireAdmin();
  const season = Number(form.get("season"));
  await (await db()).tx(async (t) => {
    const rows = await t.query("update seasons set finished = $2::boolean where year = $1::int returning year", [season, form.get("finished") === "true"]);
    if (rows.length) await recomputeSeason(t, season);
  });
  redirect(`/admin?sezon=${season}`);
}
