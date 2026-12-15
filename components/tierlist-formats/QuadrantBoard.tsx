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
import {
  DEFAULT_QUADRANT_AXES,
  type FormatSavePayload,
  type QuadrantAxes,
} from "@/lib/tierlist-formats";
import { QuadrantPlane } from "./FormatResultView";
import TrackCard from "./TrackCard";
import type { TrackPreview } from "./useTrackPreview";
import { readFormatProgress, useWriteFormatProgress } from "./useFormatProgress";

type Points = Record<string, { x: number; y: number }>;
type QuadrantState = { axes: QuadrantAxes; points: Points };

const clamp = (value: number) => Math.min(1, Math.max(0, value));

function isQuadrantState(value: unknown): value is QuadrantState {
  if (!value || typeof value !== "object") return false;
  const state = value as QuadrantState;
  return (
    !!state.axes &&
    typeof state.axes.top === "string" &&
    !!state.points &&
    Object.values(state.points).every((p) => typeof p?.x === "number" && typeof p.y === "number")
  );
}

export default function QuadrantBoard({
  tierlistId,
  tracks,
  preview,
  onPayload,
}: {
  tierlistId: string;
  tracks: TierItem[];
  preview: TrackPreview;
  onPayload: (payload: FormatSavePayload | null) => void;
}) {
  const [state, setState] = useState<QuadrantState>(() => {
    const saved = readFormatProgress("quadrant-chart", tierlistId, tracks, isQuadrantState);
    if (!saved) return { axes: DEFAULT_QUADRANT_AXES, points: {} };
    const known = new Set(tracks.map((track) => String(track.position)));
    return {
      axes: saved.axes,
      points: Object.fromEntries(Object.entries(saved.points).filter(([key]) => known.has(key))),
    };
  });
  const [dragging, setDragging] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  useWriteFormatProgress("quadrant-chart", tierlistId, tracks, state);

  const byPosition = useMemo(
    () => new Map(tracks.map((track) => [track.position, track])),
    [tracks],
  );
  const pool = tracks.filter((track) => !state.points[track.position]);

  const payload = useMemo<FormatSavePayload>(
    () => ({
      format: "quadrant-chart",
      zones: [{ id: "plane", label: "Quadrant", color: "#7eb8ff" }],
      placements: { plane: Object.keys(state.points).map(Number) },
      points: state.points,
      axes: state.axes,
    }),
    [state],
  );
  useEffect(() => onPayload(payload), [onPayload, payload]);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
  );

  const setPoint = (position: number, point: { x: number; y: number } | null) =>
    setState((prev) => {
      const points = { ...prev.points };
      if (point) points[position] = point;
      else delete points[position];
      return { ...prev, points };
    });

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragging(null);
    const position = Number(String(active.id).slice(2));
    if (!over) return;
    if (over.id === "pool") return setPoint(position, null);
    const rect = active.rect.current.translated;
    if (!rect) return;
    setPoint(position, {
      x: clamp((rect.left + rect.width / 2 - over.rect.left) / over.rect.width),
      y: clamp((rect.top + rect.height / 2 - over.rect.top) / over.rect.height),
    });
  };

  const draggingItem = dragging !== null ? byPosition.get(dragging) : null;

  return (
    <DndContext
      id="tierlist-quadrant"
      sensors={sensors}
      onDragStart={({ active }) => setDragging(Number(String(active.id).slice(2)))}
      onDragCancel={() => setDragging(null)}
      onDragEnd={onDragEnd}
    >
      <div className="no-export mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(["top", "bottom", "left", "right"] as const).map((axis) => (
          <label key={axis} className="text-xs text-[color:var(--muted)]">
            {{ top: "Haut", bottom: "Bas", left: "Gauche", right: "Droite" }[axis]}
            <input
              className="input mt-1 h-9 text-sm"
              value={state.axes[axis]}
              maxLength={40}
              onChange={(event) =>
                setState((prev) => ({
                  ...prev,
                  axes: { ...prev.axes, [axis]: event.target.value },
                }))
              }
            />
          </label>
        ))}
      </div>
      <DroppablePlane axes={state.axes} points={state.points} byPosition={byPosition}>
        <div
          className={`absolute inset-0 ${selected !== null ? "cursor-crosshair" : ""}`}
          onClick={(event) => {
            if (selected === null) return;
            const rect = event.currentTarget.getBoundingClientRect();
            setPoint(selected, {
              x: clamp((event.clientX - rect.left) / rect.width),
              y: clamp((event.clientY - rect.top) / rect.height),
            });
            setSelected(null);
          }}
        />
        {Object.entries(state.points).map(([position, point]) => {
          const item = byPosition.get(Number(position));
          if (!item) return null;
          return (
            <div
              key={position}
              className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
            >
              <DraggableChip
                item={item}
                preview={preview}
                size={48}
                selected={selected === item.position}
                onSelect={setSelected}
              />
            </div>
          );
        })}
      </DroppablePlane>

      <div className="no-export mt-6">
        <p className="mb-1 text-sm font-medium text-[color:var(--muted)]">
          À placer · {pool.length}/{tracks.length}
        </p>
        <p className="mb-2 text-xs text-[color:var(--muted)]">
          Glisse un morceau sur le graphique, ou touche-le puis touche l’endroit voulu.
        </p>
        <DroppablePool
          onClick={() => {
            if (selected === null) return;
            setPoint(selected, null);
            setSelected(null);
          }}
        >
          {pool.length === 0 ? (
            <p className="self-center text-xs text-[color:var(--muted)]">Tout est placé !</p>
          ) : (
            pool.map((item) => (
              <DraggableChip
                key={item.position}
                item={item}
                preview={preview}
                size={64}
                selected={selected === item.position}
                onSelect={setSelected}
              />
            ))
          )}
        </DroppablePool>
      </div>
      <DragOverlay>
        {draggingItem ? <TrackCard item={draggingItem} preview={preview} size={48} /> : null}
      </DragOverlay>
    </DndContext>
  );
}

function DroppablePlane(props: Omit<React.ComponentProps<typeof QuadrantPlane>, "planeRef">) {
  const { setNodeRef } = useDroppable({ id: "plane" });
  return <QuadrantPlane {...props} planeRef={setNodeRef} />;
}

function DroppablePool({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: "pool" });
  return (
    <div
      ref={setNodeRef}
      onClick={onClick}
      className={`card flex min-h-[88px] flex-wrap gap-2 p-3 ${isOver ? "bg-[color:var(--accent)]/10" : ""}`}
    >
      {children}
    </div>
  );
}

function DraggableChip({
  item,
  preview,
  size,
  selected,
  onSelect,
}: {
  item: TierItem;
  preview: TrackPreview;
  size: number;
  selected: boolean;
  onSelect: (position: number | null) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `t:${item.position}`,
  });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className="cursor-grab touch-manipulation"
      onClick={(event) => {
        event.stopPropagation();
        onSelect(selected ? null : item.position);
      }}
    >
      <TrackCard
        item={item}
        preview={preview}
        size={size}
        selected={selected}
        dimmed={isDragging}
      />
    </div>
  );
}
