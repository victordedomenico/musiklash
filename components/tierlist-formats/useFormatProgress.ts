"use client";

import { useEffect } from "react";
import type { TierItem } from "@/components/TierlistBoard";
import { clearGameProgress, readGameProgress, writeGameProgress } from "@/lib/local-game-progress";

// Format players are client-only (loaded with ssr: false), so local storage
// can be read directly while computing initial state.

export function trackSignature(tracks: TierItem[]) {
  return tracks.map((track) => `${track.position}:${track.deezerTrackId}`).join(",");
}

export function readFormatProgress<T>(
  format: string,
  tierlistId: string,
  tracks: TierItem[],
  isValid: (value: unknown) => value is T,
): T | null {
  try {
    return readGameProgress(
      window.localStorage,
      `tierlist-${format}`,
      tierlistId,
      trackSignature(tracks),
      isValid,
    );
  } catch {
    return null;
  }
}

export function useWriteFormatProgress<T>(
  format: string,
  tierlistId: string,
  tracks: TierItem[],
  data: T,
) {
  const signature = trackSignature(tracks);
  useEffect(() => {
    try {
      writeGameProgress(window.localStorage, `tierlist-${format}`, tierlistId, signature, data);
    } catch {
      // Storage is optional.
    }
  }, [format, tierlistId, signature, data]);
}

export function clearFormatProgress(format: string, tierlistId: string) {
  try {
    clearGameProgress(window.localStorage, `tierlist-${format}`, tierlistId);
  } catch {
    // Storage is optional.
  }
}
