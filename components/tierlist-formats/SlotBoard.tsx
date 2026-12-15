"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import type { TierItem } from "@/components/TierlistBoard";
import type { TierConfig } from "@/lib/tierlist-tiers";
import {
  ALIGNMENT_LABELS,
  pyramidRows,
  rankZones,
  type FormatSavePayload,
} from "@/lib/tierlist-formats";
import TrackCard from "./TrackCard";
import type { TrackPreview } from "./useTrackPreview";
import { readFormatProgress, useWriteFormatProgress } from "./useFormatProgress";

export type SlotFormat =
  | "pyramid"
  | "grid"
  | "top-9"
  | "rankings"
  | "top"
  | "mount-rushmore"
  | "alignment-chart";

const POOL = "__pool__";
const TOP_SIZES = [3, 5, 10] as const;

type SlotState = { zones: TierConfig[]; placements: Record<string, number[]> };

function defaultZones(format: SlotFormat, count: number, topSize: number): TierConfig[] {
  switch (format) {
    case "top-9":
      return rankZones(9);
    case "mount-rushmore":
      return rankZones(4);
    case "top":
      return rankZones(Math.min(topSize, count));
    case "alignment-chart":
      return ALIGNMENT_LABELS.map((label, i) => ({ id: `align-${i}`, label, color: "#3f3f46" }));
    default:
      return rankZones(count);
  }
}

function emptyState(format: SlotFormat, count: number, topSize = 10): SlotState {
  const zones = defaultZones(format, count, topSize);
  return { zones, placements: Object.fromEntries(zones.map((zone) => [zone.id, []])) };
}

function isSlotState(value: unknown): value is SlotState {
  if (!value || typeof value !== "object") return false;
  const state = value as SlotState;
  return (
    Array.isArray(state.zones) &&
    state.zones.every((zone) => typeof zone?.id === "string" && typeof zone.label === "string") &&
    !!state.placements &&
    typeof state.placements === "object" &&
    Object.values(state.placements).every(
      (list) => Array.isArray(list) && list.every(Number.isInteger),
    )
  );
}

export default function SlotBoard({
  format,
  tierlistId,
  tracks,
  preview,
  onPayload,
}: {
  format: SlotFormat;
  tierlistId: string;
  tracks: TierItem[];
  preview: TrackPreview;
  onPayload: (payload: FormatSavePayload | null) => void;
}) {
  const capacity = format === "alignment-chart" ? Infinity : 1;
  const [state, setState] = useState<SlotState>(() => {
    const saved = readFormatProgress(format, tierlistId, tracks, isSlotState);
    if (saved) {
      const known = new Set(tracks.map((track) => track.position));
      const seen = new Set<number>();
      const placements = Object.fromEntries(
        saved.zones.map((zone) => [
          zone.id,
          (saved.placements[zone.id] ?? []).filter((p) => {
            if (!known.has(p) || seen.has(p)) return false;
            seen.add(p);
            return true;
          }),
        ]),
      );
      return { zones: saved.zones, placements };
    }
    return emptyState(format, tracks.length);
  });
  const [selected, setSelected] = useState<number | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  useWriteFormatProgress(format, tierlistId, tracks, state);

  const byPosition = useMemo(
    () => new Map(tracks.map((track) => [track.position, track])),
    [tracks],
  );
  const placed = new Set(Object.values(state.placements).flat());
  const pool = tracks.filter((track) => !placed.has(track.position));

  const payload = useMemo<FormatSavePayload>(
    () => ({ format, zones: state.zones, placements: state.placements }),
    [format, state],
  );
  useEffect(() => onPayload(payload), [onPayload, payload]);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
  );

  const zoneOf = (position: number, placements: Record<string, number[]>) =>
    Object.keys(placements).find((id) => placements[id].includes(position)) ?? POOL;

  const move = (position: number, to: string) => {
    setSelected(null);
    setState((prev) => {
      const from = zoneOf(position, prev.placements);
      if (from === to) return prev;
      const placements = { ...prev.placements };
      if (from !== POOL) placements[from] = placements[from].filter((p) => p !== position);
      if (to === POOL) return { ...prev, placements };
      const target = [...(placements[to] ?? [])];
      if (target.length >= capacity) {
        // Swap: the occupant goes where the moved track came from.
        const [occupant] = target.splice(0, 1);
        if (from !== POOL) placements[from] = [...placements[from], occupant];
      }
      placements[to] = [...target, position];
      return { ...prev, placements };
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragging(null);
    if (!over) return;
    move(Number(String(active.id).slice(2)), String(over.id).slice(2));
  };

  const setTopSize = (size: number) => {
    setState((prev) => {
      const next = emptyState(format, tracks.length, size);
      for (const zone of next.zones) next.placements[zone.id] = prev.placements[zone.id] ?? [];
      return next;
    });
  };

  const renameZone = (id: string, label: string) =>
    setState((prev) => ({
      ...prev,
      zones: prev.zones.map((zone) => (zone.id === id ? { ...zone, label } : zone)),
    }));

  const slotProps = (zone: TierConfig, index: number) => ({
    zone,
    index,
    items: (state.placements[zone.id] ?? []).flatMap((p) => byPosition.get(p) ?? []),
    preview,
    selected,
    onSelect: setSelected,
    onPlace: (position: number) => move(position, zone.id),
  });

  let body: React.ReactNode;
  switch (format) {
    case "pyramid": {
      body = (
        <div className="space-y-2">
          {pyramidRows(state.zones.length).map((size, row) => {
            // Rows hold 1, 2, 3… slots, so row r starts at r(r+1)/2.
            const start = (row * (row + 1)) / 2;
            return (
              <div key={row} className="flex justify-center gap-2">
                {state.zones.slice(start, start + size).map((zone, i) => (
                  <Slot key={zone.id} {...slotProps(zone, start + i)} size={row === 0 ? 96 : 72} />
                ))}
              </div>
            );
          })}
        </div>
      );
      break;
    }
    case "grid":
    case "top-9":
      body = (
        <div
          className={`grid gap-2 ${
            format === "top-9"
              ? "mx-auto max-w-md grid-cols-3"
              : "grid-cols-[repeat(auto-fill,minmax(80px,1fr))]"
          }`}
        >
          {state.zones.map((zone, i) => (
            <Slot key={zone.id} {...slotProps(zone, i)} fill />
          ))}
        </div>
      );
      break;
    case "mount-rushmore":
      body = (
        <div className="rounded-2xl bg-gradient-to-b from-stone-400 via-stone-500 to-stone-700 p-4 sm:p-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {state.zones.map((zone, i) => (
              <Slot key={zone.id} {...slotProps(zone, i)} fill hideRank stone />
            ))}
          </div>
        </div>
      );
      break;
    case "alignment-chart":
      body = (
        <div className="grid grid-cols-3 gap-1.5">
          {state.zones.map((zone, i) => (
            <Cell
              key={zone.id}
              {...slotProps(zone, i)}
              onRename={(label) => renameZone(zone.id, label)}
            />
          ))}
        </div>
      );
      break;
    default:
      body = (
        <div className="space-y-1.5">
          {format === "top" ? (
            <div className="no-export mb-3 flex items-center gap-2">
              <span className="text-sm text-[color:var(--muted)]">Taille du top :</span>
              {[...new Set(TOP_SIZES.map((size) => Math.min(size, tracks.length)))].map((size) => (
                <button
                  key={size}
                  type="button"
                  className="btn-chip"
                  data-active={state.zones.length === size}
                  onClick={() => setTopSize(size)}
                >
                  Top {size}
                </button>
              ))}
            </div>
          ) : null}
          {state.zones.map((zone, i) => (
            <Row key={zone.id} {...slotProps(zone, i)} />
          ))}
        </div>
      );
  }

  const draggingItem = dragging !== null ? byPosition.get(dragging) : null;

  return (
    <DndContext
      id={`tierlist-${format}`}
      sensors={sensors}
      onDragStart={({ active }) => setDragging(Number(String(active.id).slice(2)))}
      onDragCancel={() => setDragging(null)}
      onDragEnd={onDragEnd}
    >
      {body}
      <Pool
        items={pool}
        total={tracks.length}
        preview={preview}
        selected={selected}
        onSelect={setSelected}
        onPlace={(position) => move(position, POOL)}
        hint={
          capacity === 1
            ? "Glisse un morceau sur une place, ou touche-le puis touche la place voulue."
            : "Glisse un morceau dans une case, ou touche-le puis touche la case voulue."
        }
      />
      <DragOverlay>
        {draggingItem ? <TrackCard item={draggingItem} preview={preview} size={64} /> : null}
      </DragOverlay>
    </DndContext>
  );
}

// ─── Pieces ──────────────────────────────────────────────────────────────────

type SlotInnerProps = {
  zone: TierConfig;
  index: number;
  items: TierItem[];
  preview: TrackPreview;
  selected: number | null;
  onSelect: (position: number | null) => void;
  onPlace: (position: number) => void;
};

function DraggableTrack({
  item,
  preview,
  selected,
  onSelect,
  onPlace,
  ...cardProps
}: {
  item: TierItem;
  preview: TrackPreview;
  selected: number | null;
  onSelect: (position: number | null) => void;
  /** Tapping this track while another is selected drops the selected one here. */
  onPlace?: (position: number) => void;
  size?: number;
  fill?: boolean;
  className?: string;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `t:${item.position}`,
  });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={`cursor-grab touch-manipulation ${cardProps.fill ? "w-full" : ""}`}
      onClick={(event) => {
        event.stopPropagation();
        if (selected !== null && selected !== item.position && onPlace) onPlace(selected);
        else onSelect(selected === item.position ? null : item.position);
      }}
    >
      <TrackCard
        item={item}
        preview={preview}
        selected={selected === item.position}
        dimmed={isDragging}
        {...cardProps}
      />
    </div>
  );
}

function Slot({
  zone,
  index,
  items,
  preview,
  selected,
  onSelect,
  onPlace,
  size = 80,
  fill = false,
  hideRank = false,
  stone = false,
}: SlotInnerProps & { size?: number; fill?: boolean; hideRank?: boolean; stone?: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: `z:${zone.id}` });
  const item = items[0];
  const shape = stone ? "rounded-[40%_40%_12px_12px]" : "rounded-lg";
  return (
    <div
      ref={setNodeRef}
      onClick={() => selected !== null && onPlace(selected)}
      className={`relative ${fill ? "aspect-square w-full" : ""} ${shape} border-2 border-dashed transition ${
        isOver
          ? "border-[color:var(--accent)] bg-[color:var(--accent)]/10"
          : stone
            ? "border-stone-200/50 bg-stone-800/30"
            : "border-[color:var(--border)] bg-[color:var(--surface-2)]/50"
      } ${selected !== null && !item ? "cursor-pointer" : ""}`}
      style={fill ? undefined : { width: size + 4, height: size + 4 }}
    >
      {item ? (
        <DraggableTrack
          item={item}
          preview={preview}
          selected={selected}
          onSelect={onSelect}
          onPlace={onPlace}
          size={size}
          fill={fill}
          className={`!border-0 ${shape}`}
        />
      ) : (
        <span
          className={`absolute inset-0 flex items-center justify-center font-black ${
            stone ? "text-stone-200/50" : "text-[color:var(--muted)]/50"
          } ${fill || size >= 80 ? "text-3xl" : "text-xl"}`}
        >
          {hideRank ? "?" : index + 1}
        </span>
      )}
      {item && !hideRank ? (
        <span className="pointer-events-none absolute -left-1.5 -top-1.5 z-10 flex h-6 min-w-6 items-center justify-center rounded-full bg-black px-1 text-xs font-black text-white ring-2 ring-[color:var(--surface)]">
          {index + 1}
        </span>
      ) : null}
    </div>
  );
}

function Row(props: SlotInnerProps) {
  const { zone, index, items, selected, onPlace } = props;
  const { setNodeRef, isOver } = useDroppable({ id: `z:${zone.id}` });
  const item = items[0];
  return (
    <div
      ref={setNodeRef}
      onClick={() => selected !== null && onPlace(selected)}
      className={`flex items-center gap-3 rounded-xl border p-1.5 transition ${
        isOver
          ? "border-[color:var(--accent)] bg-[color:var(--accent)]/10"
          : "border-[color:var(--border)] bg-[color:var(--surface)]"
      } ${selected !== null ? "cursor-pointer" : ""}`}
    >
      <span className="w-9 text-center text-xl font-black tabular-nums text-[color:var(--muted)]">
        {index + 1}
      </span>
      {item ? (
        <>
          <DraggableTrack
            item={item}
            preview={props.preview}
            selected={selected}
            onSelect={props.onSelect}
            onPlace={onPlace}
            size={52}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{item.title}</span>
            <span className="block truncate text-xs text-[color:var(--muted)]">{item.artist}</span>
          </span>
        </>
      ) : (
        <span className="flex h-[52px] flex-1 items-center rounded-lg border-2 border-dashed border-[color:var(--border)] px-3 text-xs text-[color:var(--muted)]">
          Dépose un morceau ici
        </span>
      )}
    </div>
  );
}

function Cell(props: SlotInnerProps & { onRename: (label: string) => void }) {
  const { zone, items, selected, onPlace } = props;
  const { setNodeRef, isOver } = useDroppable({ id: `z:${zone.id}` });
  return (
    <div
      ref={setNodeRef}
      onClick={() => selected !== null && onPlace(selected)}
      className={`min-h-[130px] rounded-xl border p-2 transition ${
        isOver
          ? "border-[color:var(--accent)] bg-[color:var(--accent)]/10"
          : "border-[color:var(--border)] bg-[color:var(--surface)]"
      } ${selected !== null ? "cursor-pointer" : ""}`}
    >
      <input
        value={zone.label}
        maxLength={40}
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => props.onRename(event.target.value)}
        aria-label="Nom de la case"
        className="mb-2 w-full bg-transparent text-center text-xs font-bold uppercase tracking-wide text-[color:var(--muted)] outline-none focus:text-[color:var(--foreground)]"
      />
      <div className="flex flex-wrap justify-center gap-1.5">
        {items.map((item) => (
          <DraggableTrack
            key={item.position}
            item={item}
            preview={props.preview}
            selected={selected}
            onSelect={props.onSelect}
            onPlace={onPlace}
            size={56}
          />
        ))}
      </div>
    </div>
  );
}

function Pool({
  items,
  total,
  preview,
  selected,
  onSelect,
  onPlace,
  hint,
}: {
  items: TierItem[];
  total: number;
  preview: TrackPreview;
  selected: number | null;
  onSelect: (position: number | null) => void;
  onPlace: (position: number) => void;
  hint: string;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `z:${POOL}` });
  return (
    <div className="no-export mt-6">
      <p className="mb-1 text-sm font-medium text-[color:var(--muted)]">
        À placer · {items.length}/{total}
      </p>
      <p className="mb-2 text-xs text-[color:var(--muted)]">{hint}</p>
      <div
        ref={setNodeRef}
        onClick={() => selected !== null && onPlace(selected)}
        className={`card flex min-h-[88px] flex-wrap gap-2 p-3 transition-colors ${
          isOver ? "bg-[color:var(--accent)]/10" : ""
        }`}
      >
        {items.length === 0 ? (
          <p className="self-center text-xs text-[color:var(--muted)]">Tout est placé !</p>
        ) : (
          items.map((item) => (
            <DraggableTrack
              key={item.position}
              item={item}
              preview={preview}
              selected={selected}
              onSelect={onSelect}
              size={64}
            />
          ))
        )}
      </div>
    </div>
  );
}
