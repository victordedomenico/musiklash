"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePreviewVolume } from "@/lib/audio-volume";
import { fetchTrackPreview } from "@/lib/deezer-preview-client";

export function useTrackPreview() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const requestRef = useRef(0);
  const [nowPlaying, setNowPlaying] = useState<{
    key: string;
    title: string;
    deezerTrackId: number;
  } | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const { volume } = usePreviewVolume();

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    return () => {
      requestRef.current += 1;
      if (!audioRef.current) return;
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current.load();
      audioRef.current = null;
    };
  }, []);

  const stop = useCallback(() => {
    requestRef.current += 1;
    audioRef.current?.pause();
    setIsPlaying(false);
    setNowPlaying(null);
  }, []);

  const playUrl = useCallback(
    (key: string, title: string, previewUrl: string, deezerTrackId: number) => {
      const request = ++requestRef.current;
      if (audioRef.current && nowPlaying?.key === key) {
        if (audioRef.current.paused) {
          void audioRef.current.play().catch(async () => {
            const fresh = await fetchTrackPreview(deezerTrackId).catch(() => null);
            if (request === requestRef.current && fresh && audioRef.current) {
              audioRef.current.src = fresh;
              void audioRef.current.play().catch(() => {
                if (request !== requestRef.current) return;
                setIsPlaying(false);
                setNowPlaying(null);
              });
            }
          });
        } else {
          audioRef.current.pause();
        }
        return;
      }

      if (!audioRef.current) {
        const audio = new Audio();
        audio.onplay = () => setIsPlaying(true);
        audio.onpause = () => setIsPlaying(false);
        audio.onended = () => {
          setIsPlaying(false);
          setNowPlaying(null);
        };
        audioRef.current = audio;
      }

      const audio = audioRef.current;
      audio.pause();
      audio.volume = volume;
      audio.src = previewUrl;
      setNowPlaying({ key, title, deezerTrackId });
      void audio.play().catch(async () => {
        const fresh = await fetchTrackPreview(deezerTrackId).catch(() => null);
        if (request !== requestRef.current) return;
        if (!fresh) {
          setIsPlaying(false);
          setNowPlaying(null);
          return;
        }
        audio.src = fresh;
        void audio.play().catch(() => {
          if (request !== requestRef.current) return;
          setIsPlaying(false);
          setNowPlaying(null);
        });
      });
    },
    [volume, nowPlaying?.key],
  );

  const playTrack = useCallback(
    async (key: string, title: string, deezerTrackId: number) => {
      const request = ++requestRef.current;
      if (audioRef.current && nowPlaying?.key === key) {
        if (audioRef.current.paused) {
          void audioRef.current.play().catch(async () => {
            const fresh = await fetchTrackPreview(deezerTrackId).catch(() => null);
            if (request === requestRef.current && fresh) playUrl(key, title, fresh, deezerTrackId);
          });
        } else {
          audioRef.current.pause();
        }
        return;
      }

      const url = await fetchTrackPreview(deezerTrackId);
      if (request !== requestRef.current || !url) return;

      playUrl(key, title, url, deezerTrackId);
    },
    [playUrl, nowPlaying?.key],
  );

  const toggle = useCallback(() => {
    requestRef.current += 1;
    if (!audioRef.current) return;
    if (audioRef.current.paused) {
      void audioRef.current.play().catch(() => null);
    } else {
      audioRef.current.pause();
    }
  }, []);

  const isPlayingKey = useCallback(
    (key: string) => nowPlaying?.key === key && isPlaying,
    [nowPlaying?.key, isPlaying],
  );

  return { nowPlaying, isPlaying, playTrack, playUrl, toggle, stop, isPlayingKey };
}
