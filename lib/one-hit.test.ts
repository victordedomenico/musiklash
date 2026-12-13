import { describe, expect, it } from "vitest";
import { ONE_HIT_YEARS } from "./community-music";
import { getOneHitPanel } from "./one-hit";

describe("OneHit yearly ballots", () => {
  it.each(ONE_HIT_YEARS)("shares a stable ballot of ten unique hits for %i", (year) => {
    const ballot = getOneHitPanel(year);
    expect(ballot).toHaveLength(10);
    expect(new Set(ballot.map((track) => track.key)).size).toBe(10);
    expect(getOneHitPanel(year)).toEqual(ballot);
  });

  it("does not construct a ballot outside the supported years", () => {
    expect(getOneHitPanel(1969)).toEqual([]);
    expect(getOneHitPanel(2027)).toEqual([]);
  });
});
