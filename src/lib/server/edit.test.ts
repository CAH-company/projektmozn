import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { connectLocal, type Db } from "../db";
import { parseTimeInput } from "../format";
import { disciplineFor, GROUPS, groupRanges, groupYears } from "../league/rules";
import { createEvent, deleteRace, deleteResult, saveResult, updateEvent, type ResultInput } from "./edit";
import { preview, publish } from "./import";

/** Minimalny PDF w układzie wyników MOZN: w każdej grupie troje zmyślonych zawodników. */
function pdf(groups: number[], runs: 1 | 2, start: string): Uint8Array {
  const word = (n: number) => "abcdefghijklm"[n];
  const pages = groups.map((g) => {
    const cells: [number, number, string][] = [
      [40, 780, "Testowo 10.01.2027"], [33, 750, "Czas startu:"], [117, 750, start], [33, 735, "GRUPA:"], [90, 735, `K${String(g).padStart(2, "0")}`],
    ];
    for (const i of [0, 1, 2]) {
      const y = 700 - i * 20;
      const t = (n: number) => `00:${n}:00`;
      cells.push([20, y, `${i + 1}.`], [40, y, `${g * 10 + i}`], [70, y, `Test${word(g)}${word(i)} Osoba`], [220, y, "Klub Testowy"], [340, y, `${groupYears(2027, g)[0]}`]);
      cells.push([365, y, t(40 + i)]);
      if (runs === 2) cells.push([415, y, "00:10:00"]);
      cells.push([460, y, t(runs === 2 ? 50 + i : 40 + i)]);
    }
    return cells.map(([x, y, s]) => `BT /F1 8 Tf ${x} ${y} Td (${s}) Tj ET`).join("\n");
  });
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + 2 * i} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ...pages.flatMap((s, i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + 2 * i} 0 R >>`,
      `<< /Length ${s.length} >>\nstream\n${s}\nendstream`,
    ]),
  ];
  let out = "%PDF-1.4\n";
  const at = objects.map((o, i) => {
    const pos = out.length;
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return pos;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(out);
}

const range = (a: number, b: number) => GROUPS.filter((g) => g >= a && g <= b);
const EVENT = { season: 2027, kind: "liga" as const, no: 3, date: "2027-01-10", place: "Testowo" };
let db: Db;

const upload = async (name: string, data: Uint8Array) =>
  (await db.query<{ id: number }>("insert into uploads (filename, data, created_by) values ($1, $2, 'test') returning id", [name, data]))[0].id;
const add = (eventId: number, uploadIds: number[], disciplines = {}, replace = false) =>
  publish(db, { ...EVENT, eventId, uploadIds, disciplines, replace, choices: {} });
const rows = (event: number, group: number) =>
  db.query<{ id: number; race_id: number; name: string; birth_year: number; status: string; place: number | null; total: number | null; points: number }>(
    `select x.id, x.race_id, a.name, a.birth_year, x.status, x.place, x.total, x.points from results x join races r on r.id = x.race_id
     join athletes a on a.id = x.athlete_id where r.event_id = $1::int and r.group_no = $2::int order by x.bib`,
    [event, group],
  );
const standing = async (group: number) =>
  (await db.query<{ total: number }>("select total from standings where season = 2027 and category = 'gen' and group_no = $1::int order by total desc", [group])).map((r) => r.total);
const input = (r: { name: string; birth_year: number; total: number | null }, o: Partial<ResultInput> = {}): ResultInput => ({
  name: r.name, birthYear: r.birth_year, isNew: false, clubId: null, bib: 1, status: "OK", place: null,
  run1: r.total, run2: null, total: r.total, note: null, rerank: true, ...o,
});

beforeAll(async () => {
  const local = await connectLocal("memory://");
  for (const f of readdirSync("supabase/migrations").sort()) await local.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  db = local;
}, 30_000);
beforeEach(async () => {
  await db.query("truncate seasons, events, uploads, races, clubs, club_aliases, athletes, athlete_aliases, results, standings restart identity cascade");
});

describe("pliki z dowolnym podziałem grup", () => {
  it.each([
    ["trzy pliki", [range(1, 4), range(5, 7), range(8, 12)]],
    ["dwa pliki", [range(1, 4), range(5, 12)]],
    ["dwa pliki z luką", [range(1, 4), range(6, 12)]],
  ])("%s", async (_, files) => {
    const id = await createEvent(db, EVENT);
    const uploads: number[] = [];
    for (const [i, f] of files.entries()) uploads.push(await upload(`plik${i}.pdf`, pdf(f, i ? 2 : 1, `0${8 + i}:00`)));
    const p = await preview(db, uploads);
    expect(p.date).toBe("2027-01-10");
    expect(p.groups.map((g) => g.group)).toEqual(files.flat());
    await add(id, uploads);
    const races = await db.query<{ group_no: number; discipline: string; courses: { start: string }[]; upload_id: number }>("select * from races order by group_no");
    expect(races.map((r) => [r.group_no, r.discipline, r.courses[0].start, r.upload_id])).toEqual(
      files.flatMap((f, i) => f.map((g) => [g, disciplineFor(g, i ? "sl" : "gs"), `${8 + i}:00`, uploads[i]])),
    );
  });

  it("dokłada pliki po kolei, nie rusza innych grup i pyta przed zastąpieniem", async () => {
    const id = await createEvent(db, EVENT);
    await add(id, [await upload("a.pdf", pdf(range(1, 4), 1, "08:00"))]);
    const before = await rows(id, 2);
    const second = await upload("b.pdf", pdf(range(6, 12), 1, "09:00"));
    // slalom w jednym przejeździe zaznaczony ręcznie tylko dla części pliku
    await add(id, [second], { 7: "SL", 8: "SL" });
    expect(await rows(id, 2)).toEqual(before);
    const types = await db.query<{ discipline: string }>("select discipline from races where group_no in (6, 7, 8, 9) order by group_no");
    expect(types.map((t) => t.discipline)).toEqual(["GS", "SL", "SL", "GS"]);
    await expect(add(id, [second])).rejects.toThrow("6–12");
    await add(id, [second], {}, true);
    expect(await rows(id, 6)).toHaveLength(3);
  });

  it("ostrzega, gdy ta sama grupa jest w dwóch plikach", async () => {
    const p = await preview(db, [await upload("a.pdf", pdf([1, 2], 1, "08:00")), await upload("b.pdf", pdf([2, 3], 1, "09:00"))]);
    expect(p.warnings.some((w) => w.startsWith("K02 jest w dwóch plikach"))).toBe(true);
  });
});

describe("poprawianie", () => {
  let id: number;
  beforeEach(async () => {
    id = await createEvent(db, EVENT);
    await add(id, [await upload("a.pdf", pdf([7], 1, "08:00"))]);
  });

  it("zmiana czasu przelicza miejsca, punkty i ranking", async () => {
    const third = (await rows(id, 7))[2];
    await saveResult(db, { id: third.id }, input(third, { run1: 3900, total: third.total }));
    expect((await rows(id, 7)).map((r) => [r.place, r.total, r.points])).toEqual([[1, 3900, 100], [2, 4000, 80], [3, 4100, 60]]);
    expect(await standing(7)).toEqual([100, 80, 60]);
  });

  it("dyskwalifikacja i usunięcie przesuwają resztę", async () => {
    const [a, b] = await rows(id, 7);
    await saveResult(db, { id: a.id }, input(a, { status: "DSQ" }));
    expect((await rows(id, 7)).find((r) => r.id === a.id)).toMatchObject({ status: "DSQ", place: null, total: null, points: 0 });
    expect(await standing(7)).toEqual([100, 80]);
    await deleteResult(db, b.id);
    expect(await standing(7)).toEqual([100]);
  });

  it("bez przeliczania zmienia tylko tę osobę, a punkty niezmienionych miejsc zostają", async () => {
    const [a, b] = await rows(id, 7);
    await db.query("update results set points = 77 where id = $1::int", [b.id]);
    await saveResult(db, { id: a.id }, input(a, { rerank: false, place: 5 }));
    await saveResult(db, { id: b.id }, input(b, { rerank: false, place: 2, bib: 99 }));
    const now = await rows(id, 7);
    expect(now.find((r) => r.id === a.id)).toMatchObject({ place: 5, points: 45 });
    expect(now.find((r) => r.id === b.id)).toMatchObject({ place: 2, points: 77 });
  });

  it("dopisuje osobę, nową tylko za zgodą, i nie pozwala na dwa wyniki", async () => {
    const [a] = await rows(id, 7);
    const target = { raceId: a.race_id };
    const nowa = input({ name: "Nowatest Osoba", birth_year: 2013, total: 4050 });
    await expect(saveResult(db, target, nowa)).rejects.toThrow("Nie ma takiej osoby");
    await expect(saveResult(db, target, input(a))).rejects.toThrow("ma już wynik");
    await saveResult(db, target, { ...nowa, isNew: true });
    expect(await standing(7)).toEqual([100, 80, 60, 50]);
  });

  it("zmienia dane zawodów, konkurencję i rodzaj", async () => {
    await updateEvent(db, id, { ...EVENT, no: 4, place: "Inne" }, { 7: "SL" });
    expect(await db.query("select category, count(*)::int as n from standings group by 1 order by 1")).toEqual([{ category: "gen", n: 3 }, { category: "sl", n: 3 }]);
    await updateEvent(db, id, { ...EVENT, kind: "ofla" }, {});
    expect(await standing(7)).toEqual([]);
    await updateEvent(db, id, EVENT, {});
    expect(await standing(7)).toEqual([100, 80, 60]);
    await expect(createEvent(db, EVENT)).rejects.toThrow("o tym numerze");
  });

  it("usuwa wyniki jednej grupy", async () => {
    await deleteRace(db, id, 7);
    expect(await standing(7)).toEqual([]);
    expect(await db.query("select 1 from events")).toHaveLength(1);
  });
});

describe("zapis", () => {
  it("czasy i przedziały grup", () => {
    expect(["38,35", "1:18.04", "", "1:75,00", "38"].map(parseTimeInput)).toEqual([3835, 7804, null, undefined, undefined]);
    expect(groupRanges([1, 2, 3, 4, 6, 8, 7])).toBe("1–4, 6–8");
  });
});
