import { describe, expect, it } from "vitest";
import {
  bracketChampion,
  bracketDraw,
  bracketMatch,
  bracketPick,
  bracketRanking,
  faceOffPairs,
  faceOffStandings,
  headToHeadChoose,
  headToHeadDone,
  headToHeadMatch,
  isFormatSavePayload,
  parseTierlistFormat,
  pyramidRows,
  rankZones,
  snakeTeamForPick,
  startBracket,
  startHeadToHead,
} from "./tierlist-formats";

describe("parseTierlistFormat", () => {
  it("falls back to the classic tier list", () => {
    expect(parseTierlistFormat("pyramid")).toBe("pyramid");
    expect(parseTierlistFormat("nope")).toBe("tierlist");
    expect(parseTierlistFormat(undefined)).toBe("tierlist");
  });
});

describe("pyramidRows", () => {
  it("grows one slot per row and keeps the remainder last", () => {
    expect(pyramidRows(1)).toEqual([1]);
    expect(pyramidRows(6)).toEqual([1, 2, 3]);
    expect(pyramidRows(8)).toEqual([1, 2, 3, 2]);
  });
});

describe("head to head", () => {
  it("sorts by the player's answers", () => {
    const truth = [5, 2, 9, 1, 7, 3]; // best first
    const rank = (p: number) => truth.indexOf(p);
    let state = startHeadToHead([1, 2, 3, 5, 7, 9]);
    let guard = 0;
    while (!headToHeadDone(state) && guard++ < 100) {
      const match = headToHeadMatch(state)!;
      state = headToHeadChoose(state, rank(match.challenger) < rank(match.opponent));
    }
    expect(state.sorted).toEqual(truth);
  });
});

describe("bracket", () => {
  it("gives byes to the first seeds only", () => {
    expect(bracketDraw([1, 2, 3, 4, 5])).toEqual([1, -1, 2, -1, 3, -1, 4, 5]);
  });

  it("plays through to a champion and ranks by round reached", () => {
    let rounds = startBracket([10, 11, 12]);
    let match = bracketMatch(rounds)!;
    expect([match.a, match.b]).toEqual([11, 12]);
    rounds = bracketPick(rounds, 12);
    match = bracketMatch(rounds)!;
    expect([match.a, match.b]).toEqual([10, 12]);
    rounds = bracketPick(rounds, 12);
    expect(bracketChampion(rounds)).toBe(12);
    expect(bracketMatch(rounds)).toBeNull();
    expect(bracketRanking(rounds)).toEqual([12, 10, 11]);
  });

  it("handles two tracks", () => {
    const rounds = bracketPick(startBracket([1, 2]), 2);
    expect(bracketChampion(rounds)).toBe(2);
  });
});

describe("snakeTeamForPick", () => {
  it("snakes back and forth", () => {
    expect([0, 1, 2, 3, 4, 5].map((p) => snakeTeamForPick(p, 2))).toEqual([0, 1, 1, 0, 0, 1]);
    expect([0, 1, 2, 3, 4, 5].map((p) => snakeTeamForPick(p, 3))).toEqual([0, 1, 2, 2, 1, 0]);
  });
});

describe("face-off", () => {
  it("is a round robin for small lists", () => {
    expect(faceOffPairs([1, 2, 3, 4])).toHaveLength(6);
  });

  it("never repeats a pair for large lists", () => {
    const pairs = faceOffPairs(Array.from({ length: 20 }, (_, i) => i));
    const keys = pairs.map(([a, b]) => [Math.min(a, b), Math.max(a, b)].join(":"));
    expect(new Set(keys).size).toBe(keys.length);
    expect(pairs.every(([a, b]) => a !== b)).toBe(true);
  });

  it("ranks by points then wins", () => {
    const standings = faceOffStandings([1, 2, 3], {
      1: { w: 0, d: 3, l: 0 },
      2: { w: 1, d: 0, l: 1 },
      3: { w: 2, d: 0, l: 0 },
    });
    expect(standings).toEqual([3, 2, 1]);
  });
});

describe("isFormatSavePayload", () => {
  it("accepts a valid payload and rejects the classic format", () => {
    const payload = {
      format: "pyramid",
      zones: rankZones(3),
      placements: { "rank-1": [2], "rank-2": [0], "rank-3": [] },
    };
    expect(isFormatSavePayload(payload)).toBe(true);
    expect(isFormatSavePayload({ ...payload, format: "tierlist" })).toBe(false);
    expect(isFormatSavePayload({ ...payload, extra: 1 })).toBe(false);
  });
});
