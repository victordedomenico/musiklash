import { z } from "zod";
import type { TierConfig } from "@/lib/tierlist-tiers";

// ─── Registry ────────────────────────────────────────────────────────────────
// A tierlist is a set of tracks; the format is how a player ranks them. The
// format is picked at play time (like TierMaker), so it lives in the saved
// session payload rather than on the tierlist itself.

export const TIERLIST_FORMAT_IDS = [
  "tierlist",
  "pyramid",
  "grid",
  "top-9",
  "rankings",
  "head-to-head",
  "bracket",
  "mount-rushmore",
  "keep-trade-cut",
  "blind-ranking",
  "alignment-chart",
  "quadrant-chart",
  "snake-draft",
  "face-off",
  "top",
] as const;

export type TierlistFormatId = (typeof TIERLIST_FORMAT_IDS)[number];
export type AltFormatId = Exclude<TierlistFormatId, "tierlist">;

export type TierlistFormatInfo = {
  id: TierlistFormatId;
  label: string;
  badge: string;
  description: string;
};

export const TIERLIST_FORMATS: TierlistFormatInfo[] = [
  {
    id: "tierlist",
    label: "Tier list",
    badge: "S A B",
    description: "Le classique : range chaque morceau dans un rang, de S+ à F.",
  },
  {
    id: "pyramid",
    label: "Pyramide",
    badge: "▲",
    description: "Une place au sommet, deux en dessous, trois ensuite…",
  },
  {
    id: "grid",
    label: "Grille",
    badge: "▦",
    description: "Ordonne tous les morceaux dans une grille numérotée.",
  },
  {
    id: "top-9",
    label: "Top 9",
    badge: "123",
    description: "Tes 9 morceaux préférés dans une grille 3×3.",
  },
  {
    id: "rankings",
    label: "Classement",
    badge: "1.",
    description: "Une liste numérotée du premier au dernier.",
  },
  {
    id: "head-to-head",
    label: "Head to head",
    badge: "VS",
    description: "Choisis entre deux morceaux jusqu’à obtenir le classement complet.",
  },
  {
    id: "bracket",
    label: "Bracket",
    badge: "⊢",
    description: "Tournoi à élimination directe jusqu’au vainqueur.",
  },
  {
    id: "mount-rushmore",
    label: "Mont Rushmore",
    badge: "4",
    description: "Les 4 morceaux qui méritent d’être gravés dans la roche.",
  },
  {
    id: "keep-trade-cut",
    label: "Keep, trade, cut",
    badge: "K T C",
    description: "Trois morceaux à la fois : un à garder, un à échanger, un à couper.",
  },
  {
    id: "blind-ranking",
    label: "Classement à l’aveugle",
    badge: "?",
    description: "Les morceaux arrivent un par un : place-les sans connaître la suite.",
  },
  {
    id: "alignment-chart",
    label: "Alignement",
    badge: "3×3",
    description: "Loyal bon, chaotique mauvais… range les morceaux par alignement.",
  },
  {
    id: "quadrant-chart",
    label: "Quadrant",
    badge: "┼",
    description: "Place librement les morceaux sur deux axes.",
  },
  {
    id: "snake-draft",
    label: "Snake draft",
    badge: "↯",
    description: "Compose des équipes en draftant à tour de rôle (1-2-2-1).",
  },
  {
    id: "face-off",
    label: "Face-off",
    badge: ">=<",
    description: "Une série de duels : meilleur, égal ou moins bon.",
  },
  {
    id: "top",
    label: "Top liste",
    badge: "TOP",
    description: "Seulement tes N préférés (top 3, 5 ou 10).",
  },
];

export function isTierlistFormat(value: unknown): value is TierlistFormatId {
  return typeof value === "string" && (TIERLIST_FORMAT_IDS as readonly string[]).includes(value);
}

export function parseTierlistFormat(value: unknown): TierlistFormatId {
  return isTierlistFormat(value) ? value : "tierlist";
}

export function getTierlistFormat(id: TierlistFormatId): TierlistFormatInfo {
  return TIERLIST_FORMATS.find((format) => format.id === id) ?? TIERLIST_FORMATS[0];
}

// ─── Saved payload ───────────────────────────────────────────────────────────

export type QuadrantAxes = { top: string; bottom: string; left: string; right: string };
export type FaceOffScore = { w: number; d: number; l: number };

export type FormatSavePayload = {
  format: AltFormatId;
  /** Labelled containers: rank slots, teams, alignment cells, KTC buckets… */
  zones: TierConfig[];
  /** zone id → track positions, in order. */
  placements: Record<string, number[]>;
  /** Quadrant chart: track position → coordinates in [0, 1]. */
  points?: Record<string, { x: number; y: number }>;
  axes?: QuadrantAxes;
  /** Bracket: rounds[0] is the seeded draw (-1 = bye), rounds[k] the winners of round k. */
  rounds?: number[][];
  /** Face-off: track position → wins / draws / losses. */
  scores?: Record<string, FaceOffScore>;
};

const label = z.string().max(60);
const zoneSchema = z.object({
  id: z.string().regex(/^[\w+\-]{1,64}$/),
  label,
  color: z.string().regex(/^#[\da-f]{6}$/i),
});
const positionList = z.array(z.number().int().min(-1).max(32767)).max(600);

export const formatSavePayloadSchema = z
  .object({
    format: z.enum(TIERLIST_FORMAT_IDS).exclude(["tierlist"]),
    zones: z.array(zoneSchema).min(1).max(600),
    placements: z.record(z.string().max(64), positionList),
    points: z
      .record(
        z.string().max(8),
        z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
      )
      .optional(),
    axes: z.object({ top: label, bottom: label, left: label, right: label }).optional(),
    rounds: z.array(positionList).max(12).optional(),
    scores: z
      .record(
        z.string().max(8),
        z.object({
          w: z.number().int().min(0).max(999),
          d: z.number().int().min(0).max(999),
          l: z.number().int().min(0).max(999),
        }),
      )
      .optional(),
  })
  .strict();

export function isFormatSavePayload(value: unknown): value is FormatSavePayload {
  return formatSavePayloadSchema.safeParse(value).success;
}

// ─── Shared helpers ──────────────────────────────────────────────────────────

export const RANK_COLORS = [
  "#f6c453",
  "#c9d1d9",
  "#d8925a",
  "#7eb8ff",
  "#b694ff",
  "#7de09a",
  "#ff8fb1",
  "#6fd6cf",
];

export function rankZones(count: number): TierConfig[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `rank-${i + 1}`,
    label: String(i + 1),
    color: RANK_COLORS[Math.min(i, 3)] ?? RANK_COLORS[3],
  }));
}

/** Flattens rank zones (rank-1, rank-2…) into an ordered list of positions. */
export function rankingFromPlacements(payload: Pick<FormatSavePayload, "zones" | "placements">) {
  return payload.zones.flatMap((zone) => payload.placements[zone.id] ?? []);
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Row sizes 1, 2, 3… with the last row holding whatever remains. */
export function pyramidRows(count: number): number[] {
  const rows: number[] = [];
  let remaining = count;
  for (let size = 1; remaining > 0; size++) {
    rows.push(Math.min(size, remaining));
    remaining -= size;
  }
  return rows;
}

export const ALIGNMENT_LABELS = [
  "Loyal bon",
  "Neutre bon",
  "Chaotique bon",
  "Loyal neutre",
  "Neutre strict",
  "Chaotique neutre",
  "Loyal mauvais",
  "Neutre mauvais",
  "Chaotique mauvais",
];

export const KTC_ZONES: TierConfig[] = [
  { id: "keep", label: "Keep", color: "#7de09a" },
  { id: "trade", label: "Trade", color: "#f6c453" },
  { id: "cut", label: "Cut", color: "#ff7f7f" },
];

export const DEFAULT_QUADRANT_AXES: QuadrantAxes = {
  top: "Culte",
  bottom: "Oubliable",
  left: "Chill",
  right: "Énergique",
};

export const TEAM_COLORS = ["#7eb8ff", "#ff8fb1", "#7de09a", "#f6c453"];

// ─── Head to head: binary insertion sort driven by the player ────────────────

export type HeadToHeadState = {
  order: number[];
  /** Best first. */
  sorted: number[];
  index: number;
  lo: number;
  hi: number;
};

export function startHeadToHead(order: number[]): HeadToHeadState {
  return { order, sorted: order.slice(0, 1), index: Math.min(1, order.length), lo: 0, hi: 1 };
}

export function headToHeadDone(state: HeadToHeadState) {
  return state.index >= state.order.length;
}

export function headToHeadMatch(state: HeadToHeadState) {
  if (headToHeadDone(state)) return null;
  const mid = Math.floor((state.lo + state.hi) / 2);
  return { challenger: state.order[state.index], opponent: state.sorted[mid] };
}

export function headToHeadChoose(state: HeadToHeadState, challengerWins: boolean) {
  if (headToHeadDone(state)) return state;
  const mid = Math.floor((state.lo + state.hi) / 2);
  const lo = challengerWins ? state.lo : mid + 1;
  const hi = challengerWins ? mid : state.hi;
  if (lo < hi) return { ...state, lo, hi };
  const sorted = [...state.sorted];
  sorted.splice(lo, 0, state.order[state.index]);
  return { ...state, sorted, index: state.index + 1, lo: 0, hi: sorted.length };
}

/** Upper bound of comparisons left, for the progress bar. */
export function headToHeadRemaining(state: HeadToHeadState) {
  let total = 0;
  let span = state.hi - state.lo;
  if (!headToHeadDone(state)) total += Math.ceil(Math.log2(span + 1));
  for (let size = state.sorted.length + 1; size < state.order.length; size++) {
    span = size + 1;
    total += Math.ceil(Math.log2(span));
  }
  return total;
}

// ─── Bracket ─────────────────────────────────────────────────────────────────

/** Seeds into a power-of-two draw; byes (-1) never face each other. */
export function bracketDraw(seeds: number[]): number[] {
  let size = 1;
  while (size < seeds.length) size *= 2;
  const byes = size - seeds.length;
  const draw: number[] = [];
  let next = 0;
  for (let pair = 0; pair < size / 2; pair++) {
    draw.push(seeds[next++]);
    draw.push(pair < byes ? -1 : seeds[next++]);
  }
  return draw;
}

/**
 * Completes the current round with byes and returns the updated rounds.
 * rounds[k + 1][i] is the winner of the pair (rounds[k][2i], rounds[k][2i + 1]).
 */
export function bracketAutoAdvance(rounds: number[][]): number[][] {
  const next = rounds.map((round) => [...round]);
  for (;;) {
    const winners = next[next.length - 1];
    const round = next.length >= 2 ? next[next.length - 2] : null;
    if (!round) {
      if (winners.length < 2) return next;
      next.push([]);
      continue;
    }
    fillByes(round, winners);
    if (winners.length < round.length / 2) return next; // waiting for a pick
    if (winners.length <= 1) return next; // champion crowned
    next.push([]);
  }
}

function fillByes(round: number[], winners: number[]) {
  while (winners.length < round.length / 2) {
    const a = round[winners.length * 2];
    const b = round[winners.length * 2 + 1];
    if (b === -1) winners.push(a);
    else if (a === -1) winners.push(b);
    else return;
  }
}

export function startBracket(seeds: number[]): number[][] {
  if (seeds.length < 2) return [seeds];
  return bracketAutoAdvance([bracketDraw(seeds)]);
}

export function bracketChampion(rounds: number[][]) {
  if (rounds.length < 2) return null;
  const last = rounds[rounds.length - 1];
  const final = rounds[rounds.length - 2];
  return final.length === 2 && last.length === 1 ? last[0] : null;
}

/** The match being played: the two contenders and the round index. */
export function bracketMatch(rounds: number[][]) {
  if (bracketChampion(rounds) !== null || rounds.length < 2) return null;
  const round = rounds[rounds.length - 2];
  const winners = rounds[rounds.length - 1];
  const i = winners.length;
  return { round: rounds.length - 2, a: round[i * 2], b: round[i * 2 + 1] };
}

export function bracketPick(rounds: number[][], winner: number) {
  const next = rounds.map((round) => [...round]);
  next[next.length - 1].push(winner);
  return bracketAutoAdvance(next);
}

/** Champion first, then finalist, semi-finalists… (best round reached). */
export function bracketRanking(rounds: number[][]): number[] {
  const seen = new Set<number>();
  const ranking: number[] = [];
  for (let k = rounds.length - 1; k >= 0; k--) {
    for (const position of rounds[k]) {
      if (position === -1 || seen.has(position)) continue;
      seen.add(position);
      ranking.push(position);
    }
  }
  return ranking;
}

// ─── Snake draft ─────────────────────────────────────────────────────────────

export function snakeTeamForPick(pick: number, teams: number) {
  const round = Math.floor(pick / teams);
  const index = pick % teams;
  return round % 2 === 0 ? index : teams - 1 - index;
}

// ─── Face-off ────────────────────────────────────────────────────────────────

export function faceOffPairs(
  positions: number[],
  random: () => number = Math.random,
): [number, number][] {
  if (positions.length <= 8) {
    const pairs: [number, number][] = [];
    for (let i = 0; i < positions.length; i++)
      for (let j = i + 1; j < positions.length; j++) pairs.push([positions[i], positions[j]]);
    return shuffle(pairs, random);
  }
  // Larger lists: four passes so every track plays about four duels.
  const seen = new Set<string>();
  const pairs: [number, number][] = [];
  for (let pass = 0; pass < 4; pass++) {
    const order = shuffle(positions, random);
    for (let i = 0; i + 1 < order.length; i += 2) {
      const [a, b] = order[i] < order[i + 1] ? [order[i], order[i + 1]] : [order[i + 1], order[i]];
      const key = `${a}:${b}`;
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push([order[i], order[i + 1]]);
    }
  }
  return pairs;
}

export function faceOffPoints(score: FaceOffScore) {
  return score.w * 3 + score.d;
}

export function faceOffStandings(positions: number[], scores: Record<string, FaceOffScore>) {
  const empty = { w: 0, d: 0, l: 0 };
  return [...positions].sort((a, b) => {
    const sa = scores[a] ?? empty;
    const sb = scores[b] ?? empty;
    return faceOffPoints(sb) - faceOffPoints(sa) || sb.w - sa.w || sa.l - sb.l;
  });
}
