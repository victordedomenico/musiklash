"use client";

// Formats where the player answers a sequence of prompts (duels, picks…)
// instead of dragging tracks around. Each keeps its progress locally and
// reports a save payload once finished.

import { useEffect, useMemo, useState } from "react";
import { Undo2 } from "lucide-react";
import type { TierItem } from "@/components/TierlistBoard";
import type { TierConfig } from "@/lib/tierlist-tiers";
import {
  KTC_ZONES,
  TEAM_COLORS,
  bracketChampion,
  bracketMatch,
  bracketPick,
  bracketRanking,
  faceOffPairs,
  faceOffStandings,
  headToHeadChoose,
  headToHeadDone,
  headToHeadMatch,
  headToHeadRemaining,
  rankZones,
  shuffle,
  snakeTeamForPick,
  startBracket,
  startHeadToHead,
  type FaceOffScore,
  type FormatSavePayload,
  type HeadToHeadState,
} from "@/lib/tierlist-formats";
import FormatResultView, { bracketRoundName } from "./FormatResultView";
import TrackCard from "./TrackCard";
import type { TrackPreview } from "./useTrackPreview";
import { readFormatProgress, useWriteFormatProgress } from "./useFormatProgress";

type FlowProps = {
  tierlistId: string;
  tracks: TierItem[];
  preview: TrackPreview;
  onPayload: (payload: FormatSavePayload | null) => void;
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const isIntList = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every(Number.isInteger);

function rankPayload(
  format: FormatSavePayload["format"],
  ranking: number[],
  extra: Partial<FormatSavePayload> = {},
): FormatSavePayload {
  return {
    format,
    zones: rankZones(ranking.length),
    placements: Object.fromEntries(ranking.map((position, i) => [`rank-${i + 1}`, [position]])),
    ...extra,
  };
}

function useReportPayload(
  onPayload: FlowProps["onPayload"],
  payload: FormatSavePayload | null,
) {
  useEffect(() => onPayload(payload), [onPayload, payload]);
}

function useTrackMap(tracks: TierItem[]) {
  return useMemo(() => new Map(tracks.map((track) => [track.position, track])), [tracks]);
}

// ─── Shared UI ───────────────────────────────────────────────────────────────

function Progress({ done, total, label }: { done: number; total: number; label: string }) {
  const percent = total ? Math.round((done / total) * 100) : 100;
  return (
    <div className="no-export mb-5">
      <div className="mb-1 flex justify-between text-xs text-[color:var(--muted)]">
        <span>{label}</span>
        <span className="tabular-nums">{percent}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[color:var(--surface-2)]">
        <div
          className="h-full rounded-full bg-[color:var(--accent)] transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function UndoButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="no-export btn-ghost h-8 px-2 text-xs disabled:opacity-40"
    >
      <Undo2 size={14} /> Annuler le dernier choix
    </button>
  );
}

function Duel({
  a,
  b,
  preview,
  onPick,
  middle,
  labels = ["Choisir", "Choisir"],
}: {
  a: TierItem;
  b: TierItem;
  preview: TrackPreview;
  onPick: (winner: TierItem) => void;
  middle?: React.ReactNode;
  labels?: [string, string];
}) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
      {[a, b].map((item, i) => (
        <div key={item.position} className={`min-w-0 ${i === 1 ? "order-3" : ""}`}>
          <TrackCard item={item} preview={preview} fill showMeta />
          <button
            type="button"
            className="btn-primary mt-3 w-full justify-center"
            onClick={() => onPick(item)}
          >
            {labels[i]}
          </button>
        </div>
      ))}
      <div className="order-2 flex flex-col items-center gap-2">
        <span className="text-2xl font-black text-[color:var(--muted)]">VS</span>
        {middle}
      </div>
    </div>
  );
}

function Finished({
  payload,
  tracks,
  onUndo,
}: {
  payload: FormatSavePayload;
  tracks: TierItem[];
  onUndo?: () => void;
}) {
  return (
    <div>
      <div className="no-export mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-100">
        <span>Terminé ! Sauvegarde ton résultat pour le partager.</span>
        {onUndo ? <UndoButton onClick={onUndo} disabled={false} /> : null}
      </div>
      <FormatResultView payload={payload} tracks={tracks} />
    </div>
  );
}

// ─── Head to head ────────────────────────────────────────────────────────────

function isHeadToHead(value: unknown): value is HeadToHeadState {
  return (
    isObject(value) &&
    isIntList(value.order) &&
    isIntList(value.sorted) &&
    Number.isInteger(value.index) &&
    Number.isInteger(value.lo) &&
    Number.isInteger(value.hi)
  );
}

export function HeadToHeadFlow({ tierlistId, tracks, preview, onPayload }: FlowProps) {
  const byPosition = useTrackMap(tracks);
  const [state, setState] = useState<HeadToHeadState>(
    () =>
      readFormatProgress("head-to-head", tierlistId, tracks, isHeadToHead) ??
      startHeadToHead(shuffle(tracks.map((track) => track.position))),
  );
  const [history, setHistory] = useState<HeadToHeadState[]>([]);
  useWriteFormatProgress("head-to-head", tierlistId, tracks, state);

  const done = headToHeadDone(state);
  const payload = useMemo(
    () => (done ? rankPayload("head-to-head", state.sorted) : null),
    [done, state.sorted],
  );
  useReportPayload(onPayload, payload);

  const undo = () => {
    setState(history[history.length - 1]);
    setHistory((prev) => prev.slice(0, -1));
  };

  if (payload) return <Finished payload={payload} tracks={tracks} onUndo={history.length ? undo : undefined} />;

  const match = headToHeadMatch(state)!;
  const challenger = byPosition.get(match.challenger)!;
  const opponent = byPosition.get(match.opponent)!;
  const remaining = headToHeadRemaining(state);
  const answered = history.length;

  return (
    <div>
      <Progress
        done={answered}
        total={answered + remaining}
        label={`Duel ${answered + 1} · environ ${remaining} restant${remaining > 1 ? "s" : ""}`}
      />
      <p className="mb-4 text-center text-lg font-bold">Lequel préfères-tu ?</p>
      <Duel
        a={challenger}
        b={opponent}
        preview={preview}
        onPick={(winner) => {
          preview.stop();
          setHistory((prev) => [...prev, state]);
          setState(headToHeadChoose(state, winner.position === challenger.position));
        }}
      />
      <div className="mt-4 flex justify-center">
        <UndoButton onClick={undo} disabled={!history.length} />
      </div>
    </div>
  );
}

// ─── Bracket ─────────────────────────────────────────────────────────────────

const isRounds = (value: unknown): value is number[][] =>
  Array.isArray(value) && value.length > 0 && value.every(isIntList);

export function BracketFlow({ tierlistId, tracks, preview, onPayload }: FlowProps) {
  const byPosition = useTrackMap(tracks);
  const [rounds, setRounds] = useState<number[][]>(
    () =>
      readFormatProgress("bracket", tierlistId, tracks, isRounds) ??
      startBracket(shuffle(tracks.map((track) => track.position))),
  );
  const [history, setHistory] = useState<number[][][]>([]);
  useWriteFormatProgress("bracket", tierlistId, tracks, rounds);

  const champion = bracketChampion(rounds);
  const payload = useMemo(
    () => (champion !== null ? rankPayload("bracket", bracketRanking(rounds), { rounds }) : null),
    [champion, rounds],
  );
  useReportPayload(onPayload, payload);

  const undo = () => {
    setRounds(history[history.length - 1]);
    setHistory((prev) => prev.slice(0, -1));
  };

  if (payload) return <Finished payload={payload} tracks={tracks} onUndo={history.length ? undo : undefined} />;

  const match = bracketMatch(rounds)!;
  const totalRounds = Math.log2(rounds[0].length);
  const realMatches = tracks.length - 1;
  const played = rounds.slice(1).reduce((sum, round) => sum + round.length, 0) -
    rounds[0].filter((p) => p === -1).length;

  return (
    <div>
      <Progress
        done={played}
        total={realMatches}
        label={`${bracketRoundName(match.round, totalRounds)} · match ${played + 1}/${realMatches}`}
      />
      <p className="mb-4 text-center text-lg font-bold">Qui passe au tour suivant ?</p>
      <Duel
        a={byPosition.get(match.a)!}
        b={byPosition.get(match.b)!}
        preview={preview}
        onPick={(winner) => {
          preview.stop();
          setHistory((prev) => [...prev, rounds]);
          setRounds(bracketPick(rounds, winner.position));
        }}
      />
      <div className="mt-4 flex justify-center">
        <UndoButton onClick={undo} disabled={!history.length} />
      </div>
    </div>
  );
}

// ─── Blind ranking ───────────────────────────────────────────────────────────

type BlindState = { order: number[]; slots: number[] };

function isBlind(value: unknown): value is BlindState {
  return isObject(value) && isIntList(value.order) && isIntList(value.slots);
}

export function BlindRankingFlow({ tierlistId, tracks, preview, onPayload }: FlowProps) {
  const byPosition = useTrackMap(tracks);
  const [state, setState] = useState<BlindState>(
    () =>
      readFormatProgress("blind-ranking", tierlistId, tracks, isBlind) ?? {
        order: shuffle(tracks.map((track) => track.position)),
        slots: tracks.map(() => -1),
      },
  );
  useWriteFormatProgress("blind-ranking", tierlistId, tracks, state);

  const placedCount = state.slots.filter((slot) => slot !== -1).length;
  const done = placedCount === state.order.length;
  const payload = useMemo(
    () => (done ? rankPayload("blind-ranking", state.slots) : null),
    [done, state.slots],
  );
  useReportPayload(onPayload, payload);

  if (payload) return <Finished payload={payload} tracks={tracks} />;

  const current = byPosition.get(state.order[placedCount])!;

  return (
    <div>
      <Progress
        done={placedCount}
        total={state.order.length}
        label={`Morceau ${placedCount + 1}/${state.order.length} · aucun retour en arrière possible`}
      />
      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <div className="no-export md:sticky md:top-24 md:self-start">
          <p className="mb-2 text-center text-xs font-bold uppercase tracking-wider text-[color:var(--muted)]">
            À placer maintenant
          </p>
          <div className="mx-auto max-w-[220px]">
            <TrackCard item={current} preview={preview} fill showMeta />
          </div>
          <p className="mt-3 text-center text-xs text-[color:var(--muted)]">
            Touche une place libre. Tu ne sais pas ce qui arrive ensuite !
          </p>
        </div>
        <ol className="space-y-1.5">
          {state.slots.map((slot, i) => {
            const item = slot === -1 ? null : byPosition.get(slot);
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={!!item}
                  onClick={() =>
                    setState((prev) => {
                      const slots = [...prev.slots];
                      slots[i] = current.position;
                      return { ...prev, slots };
                    })
                  }
                  className={`flex w-full items-center gap-3 rounded-xl border p-1.5 text-left transition ${
                    item
                      ? "border-[color:var(--border)] bg-[color:var(--surface)]"
                      : "border-dashed border-[color:var(--border)] hover:border-[color:var(--accent)] hover:bg-[color:var(--accent)]/10"
                  }`}
                >
                  <span className="w-9 text-center text-xl font-black tabular-nums text-[color:var(--muted)]">
                    {i + 1}
                  </span>
                  {item ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.coverUrl ?? ""}
                        alt=""
                        className="h-11 w-11 rounded-lg object-cover"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{item.title}</span>
                        <span className="block truncate text-xs text-[color:var(--muted)]">
                          {item.artist}
                        </span>
                      </span>
                    </>
                  ) : (
                    <span className="flex h-11 items-center text-xs text-[color:var(--muted)]">
                      Placer ici
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

// ─── Keep, trade, cut ────────────────────────────────────────────────────────

type KtcState = { groups: number[][]; index: number; placements: Record<string, number[]> };

function isKtc(value: unknown): value is KtcState {
  return (
    isObject(value) &&
    isRounds(value.groups) &&
    Number.isInteger(value.index) &&
    isObject(value.placements) &&
    KTC_ZONES.every((zone) => isIntList((value.placements as Record<string, unknown>)[zone.id]))
  );
}

function chunk(items: number[], size: number) {
  const groups: number[][] = [];
  for (let i = 0; i < items.length; i += size) groups.push(items.slice(i, i + size));
  return groups;
}

export function KeepTradeCutFlow({ tierlistId, tracks, preview, onPayload }: FlowProps) {
  const byPosition = useTrackMap(tracks);
  const [state, setState] = useState<KtcState>(
    () =>
      readFormatProgress("keep-trade-cut", tierlistId, tracks, isKtc) ?? {
        groups: chunk(shuffle(tracks.map((track) => track.position)), 3),
        index: 0,
        placements: { keep: [], trade: [], cut: [] },
      },
  );
  const [draft, setDraft] = useState<Record<number, string>>({});
  const [history, setHistory] = useState<KtcState[]>([]);
  useWriteFormatProgress("keep-trade-cut", tierlistId, tracks, state);

  const done = state.index >= state.groups.length;
  const payload = useMemo<FormatSavePayload | null>(
    () =>
      done ? { format: "keep-trade-cut", zones: KTC_ZONES, placements: state.placements } : null,
    [done, state.placements],
  );
  useReportPayload(onPayload, payload);

  const undo = () => {
    setState(history[history.length - 1]);
    setHistory((prev) => prev.slice(0, -1));
    setDraft({});
  };

  if (payload) return <Finished payload={payload} tracks={tracks} onUndo={history.length ? undo : undefined} />;

  const group = state.groups[state.index];
  const choices = Object.values(draft);
  const complete =
    group.every((position) => draft[position]) && new Set(choices).size === choices.length;

  const assign = (position: number, zone: string) =>
    setDraft((prev) => {
      const next = { ...prev };
      // A bucket holds one track per round: swap with whoever had it.
      const holder = group.find((p) => p !== position && next[p] === zone);
      if (holder !== undefined) {
        if (next[position]) next[holder] = next[position];
        else delete next[holder];
      }
      next[position] = zone;
      return next;
    });

  const confirm = () => {
    preview.stop();
    setHistory((prev) => [...prev, state]);
    setState((prev) => {
      const placements = { ...prev.placements };
      for (const position of group) {
        placements[draft[position]] = [...placements[draft[position]], position];
      }
      return { ...prev, index: prev.index + 1, placements };
    });
    setDraft({});
  };

  return (
    <div>
      <Progress
        done={state.index}
        total={state.groups.length}
        label={`Manche ${state.index + 1}/${state.groups.length}`}
      />
      <p className="mb-4 text-center text-lg font-bold">
        {group.length === 3
          ? "Un à garder, un à échanger, un à couper."
          : "Attribue un choix différent à chaque morceau."}
      </p>
      <div className="grid grid-cols-3 gap-3 sm:gap-6">
        {group.map((position) => {
          const item = byPosition.get(position)!;
          return (
            <div key={position} className="min-w-0">
              <TrackCard item={item} preview={preview} fill showMeta />
              <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                {KTC_ZONES.map((zone) => {
                  const active = draft[position] === zone.id;
                  return (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => assign(position, zone.id)}
                      className={`rounded-lg border px-2 py-1.5 text-xs font-bold transition ${
                        active ? "text-black" : "border-[color:var(--border)] hover:border-white/40"
                      }`}
                      style={active ? { backgroundColor: zone.color, borderColor: zone.color } : undefined}
                    >
                      {zone.label}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <UndoButton onClick={undo} disabled={!history.length} />
        <button
          type="button"
          className="btn-primary disabled:opacity-50"
          disabled={!complete}
          onClick={confirm}
        >
          Valider la manche
        </button>
      </div>
    </div>
  );
}

// ─── Snake draft ─────────────────────────────────────────────────────────────

type SnakeState = { teams: TierConfig[]; picks: number[]; started: boolean };

function isSnake(value: unknown): value is SnakeState {
  return (
    isObject(value) &&
    Array.isArray(value.teams) &&
    value.teams.every((team) => isObject(team) && typeof team.label === "string") &&
    isIntList(value.picks) &&
    typeof value.started === "boolean"
  );
}

function makeTeams(count: number, previous: TierConfig[] = []): TierConfig[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `team-${i + 1}`,
    label: previous[i]?.label ?? `Équipe ${i + 1}`,
    color: TEAM_COLORS[i],
  }));
}

function snakePlacements(state: SnakeState) {
  const placements: Record<string, number[]> = Object.fromEntries(
    state.teams.map((team) => [team.id, []]),
  );
  state.picks.forEach((position, pick) => {
    placements[state.teams[snakeTeamForPick(pick, state.teams.length)].id].push(position);
  });
  return placements;
}

export function SnakeDraftFlow({ tierlistId, tracks, preview, onPayload }: FlowProps) {
  const byPosition = useTrackMap(tracks);
  const [state, setState] = useState<SnakeState>(
    () =>
      readFormatProgress("snake-draft", tierlistId, tracks, isSnake) ?? {
        teams: makeTeams(2),
        picks: [],
        started: false,
      },
  );
  useWriteFormatProgress("snake-draft", tierlistId, tracks, state);

  const placements = useMemo(() => snakePlacements(state), [state]);
  const done = state.started && state.picks.length >= tracks.length;
  const payload = useMemo<FormatSavePayload | null>(
    () => (done ? { format: "snake-draft", zones: state.teams, placements } : null),
    [done, placements, state.teams],
  );
  useReportPayload(onPayload, payload);

  const undo = () => setState((prev) => ({ ...prev, picks: prev.picks.slice(0, -1) }));

  if (!state.started) {
    const maxTeams = Math.min(4, tracks.length);
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <p className="text-sm text-[color:var(--muted)]">
          Les équipes choisissent à tour de rôle en serpentin : 1-2-2-1-1-2… Tu fais les choix
          pour chaque équipe (idéal pour jouer à plusieurs sur le même écran).
        </p>
        <div>
          <p className="mb-2 text-sm font-medium">Nombre d’équipes</p>
          <div className="flex gap-2">
            {[2, 3, 4]
              .filter((count) => count <= maxTeams)
              .map((count) => (
                <button
                  key={count}
                  type="button"
                  className="btn-chip"
                  data-active={state.teams.length === count}
                  onClick={() => setState((prev) => ({ ...prev, teams: makeTeams(count, prev.teams) }))}
                >
                  {count}
                </button>
              ))}
          </div>
        </div>
        <div className="space-y-2">
          {state.teams.map((team) => (
            <label key={team.id} className="flex items-center gap-2">
              <span className="h-4 w-4 shrink-0 rounded-full" style={{ backgroundColor: team.color }} />
              <input
                className="input h-10"
                value={team.label}
                maxLength={40}
                onChange={(event) =>
                  setState((prev) => ({
                    ...prev,
                    teams: prev.teams.map((t) =>
                      t.id === team.id ? { ...t, label: event.target.value } : t,
                    ),
                  }))
                }
              />
            </label>
          ))}
        </div>
        <button
          type="button"
          className="btn-primary w-full justify-center"
          onClick={() => setState((prev) => ({ ...prev, started: true }))}
        >
          Lancer la draft
        </button>
      </div>
    );
  }

  if (payload)
    return (
      <Finished
        payload={payload}
        tracks={tracks}
        onUndo={state.picks.length ? undo : undefined}
      />
    );

  const teamIndex = snakeTeamForPick(state.picks.length, state.teams.length);
  const team = state.teams[teamIndex];
  const picked = new Set(state.picks);
  const pool = tracks.filter((track) => !picked.has(track.position));

  return (
    <div>
      <Progress
        done={state.picks.length}
        total={tracks.length}
        label={`Choix ${state.picks.length + 1}/${tracks.length}`}
      />
      <div
        className="no-export mb-4 rounded-xl border px-4 py-3 text-center"
        style={{ borderColor: team.color, backgroundColor: `${team.color}1a` }}
      >
        <p className="text-xs uppercase tracking-wider text-[color:var(--muted)]">À toi de choisir</p>
        <p className="text-xl font-black" style={{ color: team.color }}>
          {team.label}
        </p>
      </div>
      <div
        className="mb-6 grid gap-3"
        style={{ gridTemplateColumns: `repeat(${state.teams.length}, minmax(0, 1fr))` }}
      >
        {state.teams.map((t, i) => (
          <div
            key={t.id}
            className={`rounded-xl border p-2 ${i === teamIndex ? "" : "border-[color:var(--border)]"}`}
            style={i === teamIndex ? { borderColor: t.color } : undefined}
          >
            <p className="mb-2 truncate text-center text-xs font-bold" style={{ color: t.color }}>
              {t.label}
            </p>
            <div className="flex flex-wrap justify-center gap-1">
              {placements[t.id].map((position) => {
                const item = byPosition.get(position);
                return item ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={position}
                    src={item.coverUrl ?? ""}
                    alt={item.title}
                    title={item.title}
                    className="h-9 w-9 rounded object-cover"
                  />
                ) : null;
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-3">
        {pool.map((item) => (
          <div key={item.position} className="min-w-0">
            <TrackCard item={item} preview={preview} fill />
            <button
              type="button"
              className="btn-ghost mt-1.5 h-8 w-full justify-center text-xs"
              onClick={() => {
                preview.stop();
                setState((prev) => ({ ...prev, picks: [...prev.picks, item.position] }));
              }}
            >
              Drafter
            </button>
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-center">
        <UndoButton onClick={undo} disabled={!state.picks.length} />
      </div>
    </div>
  );
}

// ─── Face-off ────────────────────────────────────────────────────────────────

type FaceOffState = {
  pairs: [number, number][];
  index: number;
  scores: Record<string, FaceOffScore>;
  finished: boolean;
};

function isFaceOff(value: unknown): value is FaceOffState {
  return (
    isObject(value) &&
    Array.isArray(value.pairs) &&
    value.pairs.every((pair) => isIntList(pair) && pair.length === 2) &&
    Number.isInteger(value.index) &&
    isObject(value.scores) &&
    typeof value.finished === "boolean"
  );
}

export function FaceOffFlow({ tierlistId, tracks, preview, onPayload }: FlowProps) {
  const byPosition = useTrackMap(tracks);
  const [state, setState] = useState<FaceOffState>(
    () =>
      readFormatProgress("face-off", tierlistId, tracks, isFaceOff) ?? {
        pairs: faceOffPairs(tracks.map((track) => track.position)),
        index: 0,
        scores: {},
        finished: false,
      },
  );
  const [history, setHistory] = useState<FaceOffState[]>([]);
  useWriteFormatProgress("face-off", tierlistId, tracks, state);

  const done = state.finished || state.index >= state.pairs.length;
  const payload = useMemo(() => {
    if (!done) return null;
    const standings = faceOffStandings(
      tracks.map((track) => track.position),
      state.scores,
    );
    return rankPayload("face-off", standings, { scores: state.scores });
  }, [done, state.scores, tracks]);
  useReportPayload(onPayload, payload);

  const undo = () => {
    setState(history[history.length - 1]);
    setHistory((prev) => prev.slice(0, -1));
  };

  if (payload) return <Finished payload={payload} tracks={tracks} onUndo={history.length ? undo : undefined} />;

  const [left, right] = state.pairs[state.index];
  const record = (result: "left" | "draw" | "right") => {
    preview.stop();
    setHistory((prev) => [...prev, state]);
    setState((prev) => {
      const scores = { ...prev.scores };
      const bump = (position: number, key: keyof FaceOffScore) => {
        const current = scores[position] ?? { w: 0, d: 0, l: 0 };
        scores[position] = { ...current, [key]: current[key] + 1 };
      };
      if (result === "draw") {
        bump(left, "d");
        bump(right, "d");
      } else {
        bump(result === "left" ? left : right, "w");
        bump(result === "left" ? right : left, "l");
      }
      return { ...prev, scores, index: prev.index + 1 };
    });
  };

  return (
    <div>
      <Progress
        done={state.index}
        total={state.pairs.length}
        label={`Duel ${state.index + 1}/${state.pairs.length}`}
      />
      <p className="mb-4 text-center text-lg font-bold">Meilleur, égal ou moins bon ?</p>
      <Duel
        a={byPosition.get(left)!}
        b={byPosition.get(right)!}
        preview={preview}
        labels={["> Meilleur", "Meilleur <"]}
        onPick={(winner) => record(winner.position === left ? "left" : "right")}
        middle={
          <button type="button" className="btn-ghost h-9 px-3 text-sm" onClick={() => record("draw")}>
            = Égal
          </button>
        }
      />
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <UndoButton onClick={undo} disabled={!history.length} />
        <button
          type="button"
          className="no-export btn-ghost h-8 px-2 text-xs disabled:opacity-40"
          disabled={state.index === 0}
          onClick={() => {
            setHistory((prev) => [...prev, state]);
            setState((prev) => ({ ...prev, finished: true }));
          }}
        >
          Arrêter et voir le classement
        </button>
      </div>
    </div>
  );
}
