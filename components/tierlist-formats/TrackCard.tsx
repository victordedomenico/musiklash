"use client";

import { Pause, Play } from "lucide-react";
import DeezerTrackLink from "@/components/DeezerTrackLink";
import type { TierItem } from "@/components/TierlistBoard";
import type { TrackPreview } from "./useTrackPreview";

/** Cover with a play button; the base unit every format moves around. */
export default function TrackCard({
  item,
  preview,
  size = 64,
  fill = false,
  selected = false,
  dimmed = false,
  showMeta = false,
  className = "",
}: {
  item: TierItem;
  preview: TrackPreview;
  size?: number;
  /** Stretch to the parent (square) instead of a fixed size. */
  fill?: boolean;
  selected?: boolean;
  dimmed?: boolean;
  showMeta?: boolean;
  className?: string;
}) {
  const playing = preview.playingPosition === item.position;
  return (
    <div className={`min-w-0 ${fill ? "w-full" : ""}`}>
      <div
        className={`group relative select-none overflow-hidden rounded-lg border-2 bg-[color:var(--surface-2)] transition ${
          selected
            ? "border-[color:var(--accent)] ring-2 ring-[color:var(--accent)]/50"
            : "border-transparent hover:border-[color:var(--accent)]/60"
        } ${dimmed ? "opacity-40" : ""} ${fill ? "aspect-square w-full" : ""} ${className}`}
        style={fill ? undefined : { width: size, height: size }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.coverUrl ?? ""}
          alt={item.title}
          className="h-full w-full object-cover"
          draggable={false}
        />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100">
          <button
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              void preview.play(item);
            }}
            className="pointer-events-auto rounded-full bg-black/65 p-2 text-white transition hover:bg-black/80"
            aria-label={playing ? "Pause" : `Écouter ${item.title}`}
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
        </div>
        {playing ? (
          <span className="absolute left-1 top-1 h-2 w-2 animate-pulse rounded-full bg-[color:var(--accent)]" />
        ) : null}
        <span
          className="absolute right-1 top-1"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <DeezerTrackLink
            deezerTrackId={item.deezerTrackId}
            compact
            className="rounded-full bg-black/65 p-1 text-white hover:text-white"
          />
        </span>
        {!showMeta ? (
          <div className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1 py-0.5 text-[9px] leading-tight text-white">
            {item.title}
          </div>
        ) : null}
      </div>
      {showMeta ? (
        <div className="mt-1.5 min-w-0 text-center">
          <p className="truncate text-sm font-semibold">{item.title}</p>
          <p className="truncate text-xs text-[color:var(--muted)]">{item.artist}</p>
        </div>
      ) : null}
    </div>
  );
}
