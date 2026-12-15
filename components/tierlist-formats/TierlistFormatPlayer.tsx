"use client";

import { useCallback, useRef, useState } from "react";
import { Download, RotateCcw, Share2 } from "lucide-react";
import type { TierItem } from "@/components/TierlistBoard";
import { downloadNodeAsPng } from "@/lib/download-png";
import { getTierlistFormat, type AltFormatId, type FormatSavePayload } from "@/lib/tierlist-formats";
import SlotBoard, { type SlotFormat } from "./SlotBoard";
import QuadrantBoard from "./QuadrantBoard";
import {
  BlindRankingFlow,
  BracketFlow,
  FaceOffFlow,
  HeadToHeadFlow,
  KeepTradeCutFlow,
  SnakeDraftFlow,
} from "./FlowFormats";
import { useTrackPreview } from "./useTrackPreview";
import { clearFormatProgress } from "./useFormatProgress";

const SLOT_FORMATS: SlotFormat[] = [
  "pyramid",
  "grid",
  "top-9",
  "rankings",
  "top",
  "mount-rushmore",
  "alignment-chart",
];

const FLOWS = {
  "head-to-head": HeadToHeadFlow,
  bracket: BracketFlow,
  "blind-ranking": BlindRankingFlow,
  "keep-trade-cut": KeepTradeCutFlow,
  "snake-draft": SnakeDraftFlow,
  "face-off": FaceOffFlow,
} as const;

/** Client-only (loaded with ssr: false): formats shuffle and read local storage on mount. */
export default function TierlistFormatPlayer({
  format,
  tierlistId,
  tracks,
  onSave,
  saving,
}: {
  format: AltFormatId;
  tierlistId: string;
  tracks: TierItem[];
  onSave: (payload: FormatSavePayload) => void;
  saving: boolean;
}) {
  const preview = useTrackPreview();
  const [payload, setPayload] = useState<FormatSavePayload | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const exportRef = useRef<HTMLDivElement | null>(null);
  const info = getTierlistFormat(format);
  const onPayload = useCallback((next: FormatSavePayload | null) => setPayload(next), []);

  const placed = payload
    ? new Set(Object.values(payload.placements).flat().filter((p) => p !== -1)).size
    : 0;
  const isFlow = format in FLOWS;

  const reset = () => {
    preview.stop();
    clearFormatProgress(format, tierlistId);
    setPayload(null);
    setResetKey((key) => key + 1);
  };

  const download = async () => {
    if (!exportRef.current) return;
    setDownloading(true);
    try {
      await downloadNodeAsPng(exportRef.current, {
        filename: `tierlist-${format}.png`,
        backgroundColor: "var(--surface)",
      });
    } catch {
      alert("Impossible de générer l’image.");
    } finally {
      setDownloading(false);
    }
  };

  const props = { tierlistId, tracks, preview, onPayload };
  let board: React.ReactNode;
  if ((SLOT_FORMATS as string[]).includes(format)) {
    board = <SlotBoard key={resetKey} format={format as SlotFormat} {...props} />;
  } else if (format === "quadrant-chart") {
    board = <QuadrantBoard key={resetKey} {...props} />;
  } else {
    const Flow = FLOWS[format as keyof typeof FLOWS];
    board = <Flow key={resetKey} {...props} />;
  }

  return (
    <>
      <div
        ref={exportRef}
        className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)] p-3 md:p-4"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold uppercase tracking-wider text-[color:var(--muted)]">
            {info.label}
          </p>
          {preview.controls}
        </div>
        {preview.youtubePanel}
        {board}
      </div>

      <div className="no-export mt-6 flex flex-col gap-3 border-t border-[color:var(--border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-[color:var(--muted)]">
          {isFlow
            ? payload
              ? "Classement terminé."
              : "Termine le format pour sauvegarder ton résultat."
            : `${placed}/${tracks.length} morceaux placés`}
        </p>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <button
            type="button"
            onClick={download}
            disabled={downloading}
            className="btn-primary w-full justify-center text-sm disabled:opacity-50 sm:w-auto"
          >
            <Download size={14} />
            {downloading ? "Génération…" : "Télécharger en PNG"}
          </button>
          <button
            type="button"
            onClick={reset}
            className="btn-ghost w-full justify-center text-sm sm:w-auto"
          >
            <RotateCcw size={14} /> Recommencer
          </button>
          <button
            type="button"
            onClick={() => payload && onSave(payload)}
            disabled={saving || !payload || placed === 0}
            className="btn-primary w-full justify-center text-sm disabled:opacity-50 sm:w-auto"
          >
            <Share2 size={14} />
            {saving ? "Sauvegarde…" : "Sauvegarder et partager"}
          </button>
        </div>
      </div>
    </>
  );
}
