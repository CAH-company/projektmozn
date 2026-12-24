import { describe, expect, it } from "vitest";
import { gap, plural, seasonLabel, time } from "../format";
import { clubKey, personKey, slugify } from "./names";
import { bestOf, defaultDiscipline, pointsForPlace } from "./rules";
import { rank, tally } from "./standings";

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
