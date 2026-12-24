"use server";

import { redirect } from "next/navigation";
import { db, query } from "@/lib/db";
import { BANDS, type BandId } from "@/lib/league/rules";
import type { Discipline } from "@/lib/league/types";
import { localAdmin, requireAdmin, supabase } from "@/lib/server/auth";
import { ImportError, publish } from "@/lib/server/import";
import { recomputeSeason } from "@/lib/server/recompute";

export type FormState = { error: string } | null;

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

function disciplines(form: FormData) {
  const out: Partial<Record<BandId, Discipline>> = {};
  for (const b of BANDS) {
    const v = b.options.find((o) => o === form.get(`d:${b.id}`));
    if (v) out[b.id] = v;
  }
  return out;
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
  redirect(`/admin/podglad?pliki=${ids.join(",")}`);
}

export async function publishImport(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const uploadIds = text(form, "uploads").split(",").map(Number).filter((n) => Number.isSafeInteger(n) && n > 0);
  const season = Number(text(form, "season"));
  const no = Number(text(form, "no"));
  const date = text(form, "date");
  const place = text(form, "place");
  if (!Number.isInteger(season) || season < 2000 || season > 2100) return { error: "Podaj sezon, np. 2027." };
  if (!Number.isInteger(no) || no < 1 || no > 30) return { error: "Podaj numer edycji od 1 do 30." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Podaj datę zawodów." };
  if (!place) return { error: "Podaj miejsce zawodów." };
  const choices: Record<string, string> = {};
  for (const [k, v] of form) if ((k.startsWith("a:") || k.startsWith("c:")) && typeof v === "string") choices[k] = v;

  let id: number;
  try {
    id = await publish(await db(), {
      uploadIds, season, no, date, place, choices,
      kind: form.get("kind") === "ofla" ? "ofla" : "liga",
      disciplines: disciplines(form),
      replace: form.get("replace") === "on",
    });
  } catch (e) {
    if (e instanceof ImportError) return { error: e.message };
    console.error(e);
    return { error: "Nie udało się zapisać wyników. Nic nie zostało zmienione, spróbuj ponownie." };
  }
  redirect(`/zawody/${id}`);
}

export async function updateEvent(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = Number(text(form, "id"));
  const date = text(form, "date");
  const place = text(form, "place");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !place) return { error: "Podaj datę i miejsce zawodów." };
  const chosen = disciplines(form);
  await (await db()).tx(async (t) => {
    const [event] = await t.query<{ season: number }>(
      "update events set date = $2::text::date, place = $3 where id = $1::int returning season",
      [id, date, place],
    );
    if (!event) return;
    for (const b of BANDS) {
      if (!chosen[b.id]) continue;
      await t.query(
        "update races set discipline = $2 where event_id = $1::int and group_no between $3::int and $4::int and discipline <> 'PSL'",
        [id, chosen[b.id], b.from, b.to],
      );
    }
    await recomputeSeason(t, event.season);
  });
  redirect(`/zawody/${id}`);
}

export async function deleteEvent(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  if (form.get("confirm") !== "on") return { error: "Zaznacz potwierdzenie, aby usunąć zawody." };
  await (await db()).tx(async (t) => {
    const [event] = await t.query<{ season: number }>("delete from events where id = $1::int returning season", [Number(form.get("id"))]);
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
  redirect("/admin");
}
