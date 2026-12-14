import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  ONE_HIT_YEARS,
  REWIND_LANGUAGES,
  REWIND_MIN_PANEL,
  getRewindYears,
} from "./community-music";
import { getOneHitPanel, getRewindAvailability, parseRewindFilters } from "./one-hit";
import { REWIND_CATALOG } from "./rewind-catalog";

describe("Rewind yearly ballots", () => {
  it.each(ONE_HIT_YEARS)("shares a stable English ballot of ten unique hits for %i", (year) => {
    const ballot = getOneHitPanel(year);
    expect(ballot).toHaveLength(10);
    expect(new Set(ballot.map((track) => track.key)).size).toBe(10);
    expect(getOneHitPanel(year)).toEqual(ballot);
  });

  it("keeps the historical keys of unfiltered English ballots", () => {
    const [first] = getOneHitPanel(1995);
    const expected = createHash("sha256")
      .update(JSON.stringify([1995, first.title, first.artist]))
      .digest("hex");
    expect(first.key).toBe(expected);
  });

  it("does not construct a ballot outside the supported years", () => {
    expect(getOneHitPanel(1969)).toEqual([]);
    expect(getOneHitPanel(2027)).toEqual([]);
  });

  it.each(REWIND_LANGUAGES.map(({ value }) => value))("offers playable years in %s", (lang) => {
    const years = getRewindYears(getRewindAvailability(), lang, []);
    expect(years.length).toBeGreaterThan(30);
    for (const year of years) {
      expect(getOneHitPanel(year, { lang }).length).toBeGreaterThanOrEqual(REWIND_MIN_PANEL);
    }
  });

  it("only draws hits of the chosen styles", () => {
    const availability = getRewindAvailability();
    const years = getRewindYears(availability, "en", ["rock"]);
    expect(years.length).toBeGreaterThan(0);
    for (const year of years) {
      const panel = getOneHitPanel(year, { lang: "en", genres: ["rock"] });
      expect(panel.length).toBeGreaterThanOrEqual(REWIND_MIN_PANEL);
      expect(panel.every((track) => track.genre === "rock")).toBe(true);
    }
  });

  it("matches almost every French and Spanish hit to a Deezer track", () => {
    for (const lang of ["fr", "es"] as const) {
      const entries = Object.values(REWIND_CATALOG[lang]).flat();
      const matched = entries.filter(([, , deezerId]) => typeof deezerId === "number");
      expect(matched.length / entries.length).toBeGreaterThan(0.95);
    }
  });

  it("rejects unknown filters", () => {
    expect(parseRewindFilters("de", [])).toBeNull();
    expect(parseRewindFilters("fr", ["polka"])).toBeNull();
    expect(parseRewindFilters("fr", "rap")).toBeNull();
    expect(parseRewindFilters(undefined, undefined)).toEqual({ lang: "en", genres: [] });
    expect(parseRewindFilters("es", ["rap", "pop", "rap"])).toEqual({
      lang: "es",
      genres: ["pop", "rap"],
    });
  });
});
