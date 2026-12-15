// Static rendering of a saved ranking, for any non-classic format. No hooks,
// so it renders both on the server (shared results page) and in the client.
import {
  ALIGNMENT_LABELS,
  DEFAULT_QUADRANT_AXES,
  faceOffPoints,
  pyramidRows,
  rankingFromPlacements,
  type FormatSavePayload,
} from "@/lib/tierlist-formats";

export type ResultTrack = {
  position: number;
  title: string;
  artist: string;
  coverUrl: string | null;
};

function Cover({
  track,
  size = 64,
  rank,
  className = "",
}: {
  track: ResultTrack | undefined;
  size?: number;
  rank?: number;
  className?: string;
}) {
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-lg bg-[color:var(--surface-2)] ${className}`}
      style={{ width: size, height: size }}
      title={track ? `${track.title} — ${track.artist}` : undefined}
    >
      {track?.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={track.coverUrl} alt={track.title} className="h-full w-full object-cover" />
      ) : null}
      {rank !== undefined ? (
        <span className="absolute left-1 top-1 rounded bg-black/70 px-1.5 text-[11px] font-black text-white">
          {rank}
        </span>
      ) : null}
      {track && size >= 64 ? (
        <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1 py-0.5 text-[9px] leading-tight text-white">
          {track.title}
        </span>
      ) : null}
    </div>
  );
}

function RankedList({
  ranking,
  byPosition,
  extra,
}: {
  ranking: number[];
  byPosition: Map<number, ResultTrack>;
  extra?: (position: number) => string | null;
}) {
  return (
    <ol className="space-y-1.5">
      {ranking.map((position, i) => {
        const track = byPosition.get(position);
        if (!track) return null;
        return (
          <li
            key={position}
            className="flex items-center gap-3 rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] p-2"
          >
            <span className="w-8 text-center text-lg font-black tabular-nums text-[color:var(--muted)]">
              {i + 1}
            </span>
            <Cover track={track} size={48} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{track.title}</span>
              <span className="block truncate text-xs text-[color:var(--muted)]">
                {track.artist}
              </span>
            </span>
            {extra?.(position) ? (
              <span className="shrink-0 text-xs font-semibold text-[color:var(--muted)]">
                {extra(position)}
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

const ROUND_NAMES = ["Finale", "Demi-finales", "Quarts", "Huitièmes", "Seizièmes"];

export function bracketRoundName(roundIndex: number, totalRounds: number) {
  const fromEnd = totalRounds - 1 - roundIndex;
  return ROUND_NAMES[fromEnd] ?? `Tour ${roundIndex + 1}`;
}

export default function FormatResultView({
  payload,
  tracks,
}: {
  payload: FormatSavePayload;
  tracks: ResultTrack[];
}) {
  const byPosition = new Map(tracks.map((track) => [track.position, track]));
  const ranking = rankingFromPlacements(payload);

  switch (payload.format) {
    case "pyramid": {
      return (
        <div className="space-y-2">
          {pyramidRows(payload.zones.length).map((size, row) => {
            // Rows hold 1, 2, 3… slots, so row r starts at r(r+1)/2.
            const start = (row * (row + 1)) / 2;
            return (
              <div key={row} className="flex justify-center gap-2">
                {payload.zones.slice(start, start + size).map((zone, i) => (
                  <Cover
                    key={zone.id}
                    track={byPosition.get(payload.placements[zone.id]?.[0] ?? -1)}
                    size={row === 0 ? 96 : 72}
                    rank={start + i + 1}
                  />
                ))}
              </div>
            );
          })}
        </div>
      );
    }
    case "grid":
    case "top-9":
      return (
        <div
          className={`grid gap-2 ${
            payload.format === "top-9"
              ? "mx-auto max-w-md grid-cols-3"
              : "grid-cols-[repeat(auto-fill,minmax(88px,1fr))]"
          }`}
        >
          {payload.zones.map((zone, i) => (
            <Cover
              key={zone.id}
              track={byPosition.get(payload.placements[zone.id]?.[0] ?? -1)}
              size={payload.format === "top-9" ? 132 : 88}
              rank={i + 1}
              className="!h-auto !w-full aspect-square"
            />
          ))}
        </div>
      );
    case "mount-rushmore":
      return (
        <div className="rounded-2xl bg-gradient-to-b from-stone-400 via-stone-500 to-stone-700 p-4 sm:p-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {payload.zones.map((zone) => {
              const track = byPosition.get(payload.placements[zone.id]?.[0] ?? -1);
              return (
                <div key={zone.id} className="text-center">
                  <Cover
                    track={track}
                    size={140}
                    className="!h-auto !w-full aspect-square rounded-[40%_40%_12px_12px] grayscale-[35%] ring-4 ring-stone-300/40"
                  />
                  <p className="mt-2 truncate text-xs font-semibold text-stone-950">
                    {track?.artist ?? "—"}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      );
    case "bracket": {
      const rounds = payload.rounds ?? [];
      const champion = rounds.length > 1 ? rounds[rounds.length - 1][0] : undefined;
      const playable = rounds.slice(0, -1);
      return (
        <div className="space-y-4">
          {champion !== undefined ? (
            <div className="flex items-center gap-4 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4">
              <Cover track={byPosition.get(champion)} size={88} />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Vainqueur
                </p>
                <p className="text-xl font-black">{byPosition.get(champion)?.title}</p>
                <p className="text-sm text-[color:var(--muted)]">
                  {byPosition.get(champion)?.artist}
                </p>
              </div>
            </div>
          ) : null}
          <div className="flex gap-4 overflow-x-auto pb-2">
            {playable.map((round, k) => (
              <div key={k} className="flex min-w-[180px] flex-col justify-around gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[color:var(--muted)]">
                  {bracketRoundName(k, playable.length)}
                </p>
                {Array.from({ length: round.length / 2 }, (_, i) => {
                  const winner = rounds[k + 1]?.[i];
                  return (
                    <div
                      key={i}
                      className="overflow-hidden rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)]"
                    >
                      {[round[i * 2], round[i * 2 + 1]].map((position, j) => {
                        const track = byPosition.get(position);
                        return (
                          <div
                            key={j}
                            className={`flex items-center gap-2 px-2 py-1 text-xs ${
                              position === winner && position !== -1
                                ? "font-bold text-[color:var(--foreground)]"
                                : "text-[color:var(--muted)]"
                            } ${j === 0 ? "border-b border-[color:var(--border)]" : ""}`}
                          >
                            {track ? <Cover track={track} size={24} className="!rounded" /> : null}
                            <span className="truncate">{track?.title ?? "Exempt"}</span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      );
    }
    case "alignment-chart":
      return (
        <div className="grid grid-cols-3 gap-1.5">
          {payload.zones.map((zone, i) => (
            <div
              key={zone.id}
              className="min-h-[120px] rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] p-2"
            >
              <p className="mb-2 text-center text-xs font-bold uppercase tracking-wide text-[color:var(--muted)]">
                {zone.label || ALIGNMENT_LABELS[i]}
              </p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {(payload.placements[zone.id] ?? []).map((position) => (
                  <Cover key={position} track={byPosition.get(position)} size={56} />
                ))}
              </div>
            </div>
          ))}
        </div>
      );
    case "keep-trade-cut":
    case "snake-draft":
      return (
        <div
          className="grid gap-3"
          style={{ gridTemplateColumns: `repeat(${payload.zones.length}, minmax(0, 1fr))` }}
        >
          {payload.zones.map((zone) => (
            <div
              key={zone.id}
              className="overflow-hidden rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)]"
            >
              <p
                className="px-3 py-2 text-center text-sm font-black text-black/80"
                style={{ backgroundColor: zone.color }}
              >
                {zone.label}
              </p>
              <ol className="space-y-1.5 p-2">
                {(payload.placements[zone.id] ?? []).map((position, i) => {
                  const track = byPosition.get(position);
                  return (
                    <li key={position} className="flex items-center gap-2">
                      {payload.format === "snake-draft" ? (
                        <span className="w-4 text-xs font-bold text-[color:var(--muted)]">
                          {i + 1}
                        </span>
                      ) : null}
                      <Cover track={track} size={40} />
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold">{track?.title}</span>
                        <span className="block truncate text-[11px] text-[color:var(--muted)]">
                          {track?.artist}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      );
    case "quadrant-chart": {
      const axes = payload.axes ?? DEFAULT_QUADRANT_AXES;
      return <QuadrantPlane axes={axes} points={payload.points ?? {}} byPosition={byPosition} />;
    }
    case "face-off": {
      const scores = payload.scores ?? {};
      return (
        <RankedList
          ranking={ranking}
          byPosition={byPosition}
          extra={(position) => {
            const score = scores[position];
            return score
              ? `${faceOffPoints(score)} pts · ${score.w}V ${score.d}N ${score.l}D`
              : null;
          }}
        />
      );
    }
    default:
      return <RankedList ranking={ranking} byPosition={byPosition} />;
  }
}

export function QuadrantPlane({
  axes,
  points,
  byPosition,
  children,
  planeRef,
}: {
  axes: { top: string; bottom: string; left: string; right: string };
  points: Record<string, { x: number; y: number }>;
  byPosition: Map<number, ResultTrack>;
  children?: React.ReactNode;
  planeRef?: React.Ref<HTMLDivElement>;
}) {
  return (
    <div className="mx-auto w-full max-w-2xl">
      <p className="mb-1 text-center text-xs font-bold uppercase tracking-wider">{axes.top}</p>
      <div className="flex items-center gap-1">
        <p className="w-16 shrink-0 text-right text-xs font-bold uppercase tracking-wider [overflow-wrap:anywhere]">
          {axes.left}
        </p>
        <div
          ref={planeRef}
          className="relative aspect-square flex-1 rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)]"
        >
          <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-[color:var(--border)]" />
          <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-[color:var(--border)]" />
          {children ??
            Object.entries(points).map(([position, point]) => (
              <div
                key={position}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
              >
                <Cover track={byPosition.get(Number(position))} size={44} />
              </div>
            ))}
        </div>
        <p className="w-16 shrink-0 text-xs font-bold uppercase tracking-wider [overflow-wrap:anywhere]">
          {axes.right}
        </p>
      </div>
      <p className="mt-1 text-center text-xs font-bold uppercase tracking-wider">{axes.bottom}</p>
    </div>
  );
}
