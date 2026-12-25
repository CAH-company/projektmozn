import { describe, expect, it } from "vitest";
import { gap, plural, seasonLabel, time } from "../format";
import { summarize } from "../stats";
import { clubKey, givenNames, orderName, personKey, slugify } from "./names";
import { bestOf, defaultDiscipline, groupFor, groupName, groupYears, pointsForPlace } from "./rules";
import { parseBracket } from "./bracket";
import { parseCourses } from "./parse-results";
import { rank, tally, yearPlaces } from "./standings";

describe("punkty", () => {
  it("od 100 za zwycięstwo do 1 za 30. miejsce", () => {
    expect([1, 2, 3, 15, 16, 30, 31, null].map((p) => pointsForPlace(p))).toEqual([100, 80, 60, 16, 15, 1, 0, 0]);
  });
});

describe("konkurencja domyślna", () => {
  it("dwa przejazdy to slalom, jeden to gigant", () => {
    expect(defaultDiscipline(7, 2)).toBe("SL");
    expect(defaultDiscipline(5, 2)).toBe("SL-KL");
    expect(defaultDiscipline(9, 1)).toBe("GS");
    expect(defaultDiscipline(3, 1)).toBe("GS");
    expect(defaultDiscipline(3, 2)).toBe("KR");
  });
});

describe("generalka", () => {
  it("w trakcie sezonu 2027 liczy się 7 startów starszych i 5 młodszych", () => {
    expect(bestOf(2027, 7, 2, false)).toBe(7);
    expect(bestOf(2027, 1, 2, false)).toBe(5);
  });
  it("sumuje tylko najlepsze starty", () => {
    const t = tally([100, 20, 80, 60].map((points, i) => ({ event: i + 1, points, club: 1 })), 3);
    expect([t.total, t.gross]).toEqual([240, 260]);
    expect(t.counted.map((c) => c.event).sort()).toEqual([1, 3, 4]);
  });
  it("przy remisie daje to samo miejsce i pomija następne", () => {
    expect(rank([{ s: 50 }, { s: 80 }, { s: 50 }, { s: 10 }], (x) => x.s).map((x) => x.place)).toEqual([1, 2, 2, 4]);
  });
});

describe("nazwy", () => {
  it("kolejność imienia i nazwiska ani znaki diakrytyczne nie mają znaczenia", () => {
    expect(personKey("ŻÓŁĆ Łucja")).toBe(personKey("Łucja Żółć"));
    expect(slugify("Łucja Żółć")).toBe("lucja-zolc");
    expect(clubKey("KS Przykład")).toBe(clubKey("ks PRZYKLAD"));
  });
});

describe("format", () => {
  it("czasy, straty, odmiana i sezony", () => {
    expect(time(7804)).toBe("1:18,04");
    expect(time(3835)).toBe("38,35");
    expect(gap(3900, 3835)).toBe("+0,65");
    expect([1, 3, 5, 12, 22].map((n) => plural(n, "start", "starty", "startów"))).toEqual(["1 start", "3 starty", "5 startów", "12 startów", "22 starty"]);
    expect(seasonLabel(2027)).toBe("2026/27");
  });
});

describe("kategorie", () => {
  it("nazwy i roczniki zgodne z OFLA 2022 i 2026", () => {
    expect(groupName(7)).toBe("Junior C, dziewczęta");
    expect([1, 3, 5, 7, 9, 11].map((g) => groupYears(2022, g))).toEqual([[2014, 2016], [2012, 2013], [2010, 2011], [2008, 2009], [2006, 2007], [2002, 2005]]);
    expect(groupYears(2026, 8)).toEqual([2012, 2013]);
  });
});

describe("kolejność nazwiska i imienia", () => {
  const given = givenNames(["Xa Ala", "Xb Ala", "Xc Ala", "Xd Ala", "Ala Xe"]);
  it("odwraca tylko pewne przypadki", () => {
    expect(orderName("Ala Xe", given)).toBe("Xe Ala");
    expect(orderName("Xa Ala", given)).toBe("Xa Ala");
    expect(orderName("Nieznane Slowo", given)).toBe("Nieznane Slowo");
    expect(orderName("Xa - Xb Ala", given)).toBe("Xa-Xb Ala");
  });
});

describe("statystyki", () => {
  const s = (place: number | null, o = {}) => ({ kind: "liga", discipline: "GS" as const, status: place ? ("OK" as const) : ("DNF" as const), place, total: place ? 10000 + place * 100 : null, best: 10000, points: 0, ...o });
  it("średnie miejsce tylko z ukończonych, bez OFLA i DNS", () => {
    const r = summarize([s(1, { total: 10000 }), s(4), s(null), s(2, { kind: "ofla" }), s(null, { status: "DNS" as const })]);
    expect([r.starts, r.finished, r.avgPlace, r.bestPlace, r.wins, r.podiums, r.avgLoss]).toEqual([3, 2, 2.5, 1, 1, 1, 2]);
  });
});

describe("rocznik", () => {
  it("obecna kategoria wynika z rocznika i sezonu", () => {
    expect([groupFor(2027, 2013, true), groupFor(2027, 2014, false), groupFor(2027, 2016, true)]).toEqual([7, 8, 5]);
    expect(groupFor(2027, 2000, true)).toBeNull();
  });
  it("miejsce liczy się tylko wśród rówieśników z tej samej grupy, także ex aequo", () => {
    const row = (athlete_id: number, birth_year: number, total: number, group_no = 7) => ({ athlete_id, birth_year, total, group_no });
    const r = yearPlaces([row(1, 2013, 100), row(2, 2014, 90), row(3, 2013, 80), row(4, 2013, 80), row(5, 2013, 70), row(6, 2013, 60, 8)]);
    expect([1, 2, 3, 4, 5, 6].map((i) => r.get(i))).toEqual([1, 1, 2, 2, 4, 1]);
  });
});

describe("trasy z nagłówka PDF", () => {
  const row = (...cells: [number, string][]) => cells.map(([x, s]) => ({ x, y: 0, s }));
  it("rozdziela przejazdy i nie gubi braków", () => {
    const both = [
      row([33, "Ustawiacz:"], [117, "Aa Bb / Cc Dd"], [348, "Ustawiacz:"], [432, "Cc Dd / Aa Bb"]),
      row([33, "Ilość bramek:"], [140, "48"], [348, "Ilość bramek:"], [455, "50"]),
      row([33, "Czas startu:"], [117, "09:30"], [348, "Czas startu:"]),
    ];
    expect(parseCourses(both)).toEqual([
      { start: "9:30", gates: 48, setter: "Aa Bb / Cc Dd" },
      { start: null, gates: 50, setter: "Cc Dd / Aa Bb" },
    ]);
  });
  it("pusta prawa kolumna to jeden przejazd", () => {
    expect(parseCourses([row([33, "Ustawiacz:"], [117, "Aa Bb"], [348, "Ustawiacz:"])])).toEqual([{ start: null, gates: null, setter: "Aa Bb" }]);
    expect(parseCourses([])).toEqual([]);
  });
});

describe("drabinka PSL", () => {
  const at = (x: number, y: number, s: string) => ({ x, y, s });
  it("czyta pary, straty i brak rywala", () => {
    const b = parseBracket([
      at(44, 482, "1/8 Finał"), at(22, 460, "1"), at(44, 460, "Aa Bb"), at(163, 460, "Zwycięzca"), at(22, 435, "16"), at(44, 436, "Cc Dd"), at(173, 435, "+2.90"),
      at(44, 410, "Ee Ff"), at(158, 411, "Nie wystartował"),
      at(247, 448, "Aa Bb"), at(367, 448, "Zwycięzca"), at(247, 398, "Aa Bb"), at(367, 398, "Zwycięzca"),
      at(703, 123, "Mały finał :"), at(654, 110, "Gg Hh"), at(783, 110, "+00:01.36"),
    ])!;
    expect(b.map((r) => r.length)).toEqual([16, 8, 4, 4]);
    expect(b[0][0]).toMatchObject({ name: "Aa Bb", bib: 1, win: true, gap: null });
    expect(b[0][1]).toMatchObject({ name: "Cc Dd", win: false, gap: 290 });
    expect(b[0][2]).toMatchObject({ name: "Ee Ff", out: "DNS" });
    expect(b[1][1]).toBeNull();
    expect(b[3][2]).toMatchObject({ name: "Gg Hh", gap: 136 });
  });
});
