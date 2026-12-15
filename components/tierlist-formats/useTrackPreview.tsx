"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import MusicSourceAttribution from "@/components/MusicSourceAttribution";
import PreviewSourceSwitch from "@/components/PreviewSourceSwitch";
import YoutubeEmbed from "@/components/YoutubeEmbed";
import { fetchTrackPreview } from "@/lib/deezer-preview-client";
import { useBracketPreviewSource } from "@/lib/bracket-preview-source";
import { fetchYoutubeVideoId } from "@/lib/youtube-client";
import { usePreviewVolume } from "@/lib/audio-volume";
import type { TierItem } from "@/components/TierlistBoard";

/** Deezer / YouTube preview playback shared by every ranking format. */
export function useTrackPreview() {
  const { volume } = usePreviewVolume();
  const { source, setSource } = useBracketPreviewSource();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlCache = useRef<Map<number, string>>(new Map());
  const youtubeCache = useRef<Map<string, string | null>>(new Map());
  const [audioPosition, setAudioPosition] = useState<number | null>(null);
  const [youtube, setYoutube] = useState<{
    position: number;
    videoId: string;
    title: string;
    playing: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (!audioRef.current) return;
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    setAudioPosition(null);
    setYoutube((current) => (current ? { ...current, playing: false } : current));
  }, []);

  const play = useCallback(
    async (item: TierItem) => {
      if (source === "youtube") {
        if (youtube?.position === item.position) {
          setYoutube({ ...youtube, playing: !youtube.playing });
          return;
        }
        const key = `${item.artist}::${item.title}`;
        let videoId = youtubeCache.current.get(key);
        if (videoId === undefined) {
          videoId = (await fetchYoutubeVideoId(item.artist, item.title))?.videoId ?? null;
          youtubeCache.current.set(key, videoId);
        }
        audioRef.current?.pause();
        setAudioPosition(null);
        setYoutube(
          videoId ? { position: item.position, videoId, title: item.title, playing: true } : null,
        );
        return;
      }

      if (!audioRef.current) {
        audioRef.current = new Audio();
        audioRef.current.onended = () => setAudioPosition(null);
      }
      const audio = audioRef.current;
      if (audioPosition === item.position) {
        audio.pause();
        setAudioPosition(null);
        return;
      }
      let url = urlCache.current.get(item.deezerTrackId);
      if (!url) {
        url = (await fetchTrackPreview(item.deezerTrackId)) ?? undefined;
        if (url) urlCache.current.set(item.deezerTrackId, url);
      }
      if (!url) return;
      setYoutube(null);
      audio.pause();
      audio.volume = volume;
      audio.src = url;
      setAudioPosition(item.position);
      audio.play().catch(() => setAudioPosition(null));
    },
    [audioPosition, source, volume, youtube],
  );

  const changeSource = useCallback(
    (next: Parameters<typeof setSource>[0]) => {
      audioRef.current?.pause();
      setAudioPosition(null);
      setYoutube(null);
      setSource(next);
    },
    [setSource],
  );

  const playingPosition =
    source === "youtube" ? (youtube?.playing ? youtube.position : null) : audioPosition;

  const controls = (
    <div className="no-export flex flex-wrap items-center gap-2">
      <PreviewSourceSwitch source={source} onChange={changeSource} />
      <MusicSourceAttribution compact source={source} />
    </div>
  );

  const youtubePanel = youtube ? (
    <div className="no-export mb-3 overflow-hidden rounded-xl border border-[color:var(--border)] bg-[color:var(--surface-2)]">
      <div className="relative aspect-video max-h-48 w-full max-w-md">
        <YoutubeEmbed
          videoId={youtube.videoId}
          title={youtube.title}
          active={youtube.playing}
          className="absolute inset-0 h-full w-full"
        />
      </div>
      <p className="truncate px-3 py-2 text-xs font-medium">{youtube.title}</p>
    </div>
  ) : null;

  return { play, stop, playingPosition, controls, youtubePanel };
}

export type TrackPreview = ReturnType<typeof useTrackPreview>;
