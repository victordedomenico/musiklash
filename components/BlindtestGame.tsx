"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { Play, Pause, Check, X, SkipForward } from "lucide-react";
import { usePreviewVolume } from "@/lib/audio-volume";
import { useSoundFx } from "@/lib/use-sound-fx";
import {
  isCorrect,
  isSingleArtistBlindtest,
  scoreAnswer,
  maxTrackPoints,
  POINTS_TITLE_MAX,
  POINTS_ARTIST_MAX,
} from "@/lib/blindtest-utils";
import DeezerAttribution from "@/components/DeezerAttribution";
import DeezerTrackLink from "@/components/DeezerTrackLink";
import { fetchTrackPreview } from "@/lib/deezer-preview-client";

// Ré-exports pour les modules qui importaient ces constantes depuis ce composant.
export {
  TIMER_SECONDS,
  POINTS_TITLE_MAX,
  POINTS_ARTIST_MAX,
  POINTS_PER_TRACK_MAX,
  maxTrackPoints,
} from "@/lib/blindtest-utils";

// ─── Types ───────────────────────────────────────────────────────────────────

export type BlindtrackData = {
  position: number;
  deezerTrackId: number;
  title: string;
  artist: string;
  coverUrl: string | null;
};

export type BlindtestAnswer = {
  position: number;
  guessTitle: string;
  guessArtist: string;
  correctTitle: boolean;
  correctArtist: boolean;
  points: number;
  titlePoints?: number;
  artistPoints?: number;
  timeMs?: number;
  trueTitle: string;
  trueArtist: string;
  coverUrl: string | null;
};

import {
  BLINDTEST_AUTO_ADVANCE_MS,
  LEGACY_BLINDTEST_SETTINGS,
  needsManualBlindtestReveal,
  type BlindtestSettings,
} from "@/lib/blindtest-settings";

type Phase = "loading" | "playing" | "locked" | "revealed";

// ─── Sub-components ───────────────────────────────────────────────────────────

function AnswerRow({
  label,
  truth,
  guess,
  correct,
  points,
}: {
  label: string;
  truth: string;
  guess: string;
  correct: boolean;
  points: number;
}) {
  return (
    <div className="rounded-lg border border-[color:var(--border)] p-3">
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-[color:var(--muted)]">
          {label}
        </span>
        <span
          className={`flex items-center gap-1 text-xs font-bold ${
            correct ? "text-green-400" : "text-red-400"
          }`}
        >
          {correct ? <Check size={12} /> : <X size={12} />}
          {correct ? `+${points} pt${points > 1 ? "s" : ""}` : "0 pt"}
        </span>
      </div>
      <p className="font-semibold">{truth}</p>
      {!correct && guess && (
        <p className="text-sm text-[color:var(--muted)] line-through mt-0.5">{guess}</p>
      )}
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function BlindtestGame({
  tracks,
  settings = LEGACY_BLINDTEST_SETTINGS,
  onComplete,
  initialAnswers = [],
  onProgressChange,
}: {
  tracks: BlindtrackData[];
  settings?: BlindtestSettings;
  onComplete: (answers: BlindtestAnswer[], score: number) => void;
  initialAnswers?: BlindtestAnswer[];
  onProgressChange?: (answers: BlindtestAnswer[]) => void;
}) {
  const singleArtistMode = useMemo(() => isSingleArtistBlindtest(tracks), [tracks]);

  const { listenSeconds, revealSeconds, autoAdvance, hint } = settings;
  const manualReveal = needsManualBlindtestReveal(settings);
  const artistGiven = singleArtistMode || hint === "artist";
  const [idx, setIdx] = useState(initialAnswers.length);
  const [phase, setPhase] = useState<Phase>("loading");
  const [timeLeft, setTimeLeft] = useState(listenSeconds);
  const [guessTitle, setGuessTitle] = useState("");
  const [guessArtist, setGuessArtist] = useState("");
  const [answers, setAnswers] = useState<BlindtestAnswer[]>(initialAnswers);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const freshUrlRef = useRef("");
  const titleInputRef = useRef<HTMLInputElement>(null);
  // Horodatage du début du morceau courant — sert à mesurer la rapidité de réponse.
  const trackStartRef = useRef<number>(0);
  const { volume } = usePreviewVolume();
  const { play: playSound } = useSoundFx();

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = volume;
  }, [volume]);

  // Refs so the timer always sees fresh values without re-running
  const guessRef = useRef({ title: "", artist: "" });
  const idxRef = useRef(idx);
  const phaseRef = useRef<Phase>("loading");

  useEffect(() => {
    guessRef.current = { title: guessTitle, artist: guessArtist };
  }, [guessTitle, guessArtist]);

  useEffect(() => {
    idxRef.current = idx;
  }, [idx]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    return () => {
      if (!audioRef.current) return;
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current.load();
      audioRef.current = null;
    };
  }, []);

  // ── Fetch fresh preview URL for current track ─────────────────────────────
  useEffect(() => {
    const track = tracks[idx];
    freshUrlRef.current = "";
    audioRef.current?.pause();

    fetchTrackPreview(track.deezerTrackId)
      .then((preview) => {
        freshUrlRef.current = preview ?? "";
        trackStartRef.current = Date.now();
        setTimeLeft(listenSeconds);
        setPhase("playing");
      })
      .catch(() => {
        trackStartRef.current = Date.now();
        setTimeLeft(listenSeconds);
        setPhase("playing");
      });
  }, [idx, tracks, listenSeconds]);

  // ── Auto-play when phase becomes "playing" ────────────────────────────────
  useEffect(() => {
    if (phase !== "playing") return;
    const url = freshUrlRef.current;
    if (!url) return;

    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    const a = audioRef.current;
    a.onended = () => setAudioPlaying(false);
    a.pause();
    a.volume = volume;
    a.src = url;
    a.load();
    setAudioPlaying(true);
    a.play().catch(() => setAudioPlaying(false));

    return () => {
      a.pause();
    };
  }, [phase, volume]);

  // ── Stable submit (uses refs to avoid stale closures in timer) ────────────
  const submit = useCallback(() => {
    if (phaseRef.current !== "playing") return;
    const nextPhase = manualReveal || revealSeconds > 0 ? "locked" : "revealed";
    phaseRef.current = nextPhase;
    audioRef.current?.pause();
    setAudioPlaying(false);

    const { title: gt, artist: ga } = guessRef.current;
    const track = tracks[idxRef.current];
    const correctTitle = isCorrect(gt, track.title);
    const correctArtist = artistGiven ? true : isCorrect(ga, track.artist);
    const timeMs = trackStartRef.current ? Date.now() - trackStartRef.current : 0;
    // En mode artiste unique l'artiste ne rapporte aucun point : seul le titre est scoré.
    const { points, titlePoints, artistPoints } = scoreAnswer(
      correctTitle,
      artistGiven ? false : correctArtist,
      timeMs,
      listenSeconds,
    );

    setAnswers((prev) => [
      ...prev,
      {
        position: track.position,
        guessTitle: gt,
        guessArtist: artistGiven ? track.artist : ga,
        correctTitle,
        correctArtist,
        points,
        titlePoints,
        artistPoints,
        timeMs,
        trueTitle: track.title,
        trueArtist: track.artist,
        coverUrl: track.coverUrl,
      },
    ]);
    setPhase(nextPhase);
  }, [tracks, artistGiven, listenSeconds, manualReveal, revealSeconds]);

  // ── Timer ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "playing") return;
    const deadline = trackStartRef.current + listenSeconds * 1000;
    const interval = window.setInterval(() => {
      setTimeLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }, 200);
    const timeout = window.setTimeout(submit, Math.max(0, deadline - Date.now()));
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [phase, listenSeconds, submit]);

  useEffect(() => {
    if (phase !== "locked" || manualReveal) return;
    const timeout = window.setTimeout(() => setPhase("revealed"), revealSeconds * 1000);
    return () => window.clearTimeout(timeout);
  }, [phase, manualReveal, revealSeconds]);

  useEffect(() => {
    if (phase !== "revealed") return;
    const answer = answers.at(-1);
    if (answer) playSound(answer.points > 0 ? "correct" : "wrong");
  }, [phase, answers, playSound]);

  useEffect(() => {
    if (phase === "revealed") onProgressChange?.(answers);
  }, [phase, answers, onProgressChange]);

  // ── Next track / finish ───────────────────────────────────────────────────
  const goNext = useCallback(() => {
    const isLast = idx + 1 >= tracks.length;
    if (isLast) {
      onComplete(
        answers,
        answers.reduce((sum, answer) => sum + answer.points, 0),
      );
      return;
    }
    setGuessTitle("");
    setGuessArtist("");
    setPhase("loading");
    setAudioPlaying(false);
    setIdx((i) => i + 1);
    setTimeout(() => titleInputRef.current?.focus(), 300);
  }, [answers, idx, tracks.length, onComplete]);

  useEffect(() => {
    if (!autoAdvance || phase !== "revealed") return;
    const timeout = window.setTimeout(goNext, BLINDTEST_AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timeout);
  }, [autoAdvance, phase, goNext]);

  const toggleAudio = () => {
    if (!audioRef.current) return;
    if (audioPlaying) {
      audioRef.current.pause();
      setAudioPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setAudioPlaying(true);
    }
  };

  // ── Derived values ────────────────────────────────────────────────────────
  const track = tracks[idx];
  const lastAnswer = phase === "revealed" ? answers[answers.length - 1] : null;
  const currentScore = answers.reduce((s, a) => s + a.points, 0);
  const maxSoFar = (phase === "revealed" ? idx + 1 : idx) * maxTrackPoints(artistGiven);
  const timerProgress = ((listenSeconds - timeLeft) / listenSeconds) * 100;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between text-sm">
        <span className="text-[color:var(--muted)]">
          Morceau {idx + 1} / {tracks.length}
        </span>
        <span className="font-semibold tabular-nums">
          {currentScore} / {maxSoFar} pts
        </span>
      </div>

      {/* Timer bar */}
      <div className="h-1.5 w-full rounded-full bg-[color:var(--surface-2)] overflow-hidden">
        {phase === "playing" ? (
          <div
            className={`h-full rounded-full transition-all duration-1000 ${
              timeLeft > 15 ? "bg-green-400" : timeLeft > 7 ? "bg-yellow-400" : "bg-red-400"
            }`}
            style={{ width: `${100 - timerProgress}%` }}
          />
        ) : (
          <div className="h-full w-full bg-[color:var(--surface-2)]" />
        )}
      </div>

      {/* Main card */}
      <div className="card p-6 md:p-8">
        {phase === "loading" && (
          <div className="flex flex-col items-center gap-4 py-10">
            <div className="h-44 w-44 rounded-xl bg-[color:var(--surface-2)] animate-pulse" />
            <p className="text-sm text-[color:var(--muted)]">Chargement…</p>
          </div>
        )}

        {phase === "playing" && (
          <div className="flex flex-col md:flex-row gap-8 items-center">
            {/* Blurred / hidden cover */}
            <div className="relative h-44 w-44 shrink-0 rounded-xl overflow-hidden bg-[color:var(--surface-2)]">
              {hint === "cover" && track.coverUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={track.coverUrl}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                  style={{ filter: "blur(28px) brightness(0.3)", transform: "scale(1.15)" }}
                />
              )}
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                <span className="text-5xl select-none">🎵</span>
                <span
                  className={`text-2xl font-black tabular-nums ${
                    timeLeft <= 7 ? "text-red-400" : "text-white"
                  }`}
                >
                  {timeLeft}s
                </span>
              </div>
            </div>

            {/* Inputs */}
            <div className="flex-1 w-full space-y-4">
              {artistGiven ? (
                <p className="rounded-xl border border-[color:var(--border)] bg-[color:var(--surface-2)] px-3 py-2 text-sm text-[color:var(--muted)]">
                  Artiste <strong className="text-[color:var(--foreground)]">{track.artist}</strong>
                  . Devine le titre pour marquer des points.
                </p>
              ) : null}
              <div>
                <label className="text-xs font-semibold uppercase tracking-wide text-[color:var(--muted)]">
                  Titre du morceau (jusqu&apos;à +{POINTS_TITLE_MAX} pts)
                </label>
                <input
                  ref={titleInputRef}
                  className="input mt-1"
                  placeholder="Tape le titre…"
                  value={guessTitle}
                  onChange={(e) => setGuessTitle(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && submit()}
                  autoComplete="off"
                  autoFocus
                />
              </div>
              {!artistGiven ? (
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wide text-[color:var(--muted)]">
                    Artiste (jusqu&apos;à +{POINTS_ARTIST_MAX} pts)
                  </label>
                  <input
                    className="input mt-1"
                    placeholder="Tape l'artiste…"
                    value={guessArtist}
                    onChange={(e) => setGuessArtist(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && submit()}
                    autoComplete="off"
                  />
                </div>
              ) : null}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={toggleAudio}
                  className="btn-ghost"
                  aria-label={audioPlaying ? "Pause" : "Lire"}
                >
                  {audioPlaying ? <Pause size={16} /> : <Play size={16} />}
                </button>
                <button type="button" onClick={submit} className="btn-primary flex-1">
                  Valider
                </button>
                <button
                  type="button"
                  onClick={submit}
                  className="btn-ghost"
                  title="Passer ce morceau"
                >
                  <SkipForward size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        {phase === "locked" && (
          <div className="grid justify-items-center gap-4 py-12 text-center">
            <p role="status">
              {manualReveal
                ? "Réponse enregistrée."
                : `Réponse enregistrée. Révélation dans ${revealSeconds} s.`}
            </p>
            {manualReveal && (
              <button type="button" className="btn-primary" onClick={() => setPhase("revealed")}>
                Afficher la réponse
              </button>
            )}
          </div>
        )}
        {phase === "revealed" && lastAnswer && (
          <motion.div
            className="flex flex-col md:flex-row gap-8 items-start"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
          >
            {/* Revealed cover */}
            <motion.div
              className="h-44 w-44 shrink-0 rounded-xl overflow-hidden bg-[color:var(--surface-2)]"
              initial={{ scale: 0.85 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
            >
              {track.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={track.coverUrl} alt="" className="h-full w-full object-cover shadow-lg" />
              ) : (
                <div className="h-full w-full flex items-center justify-center text-4xl">🎵</div>
              )}
            </motion.div>

            {/* Answer details */}
            <div className="flex-1 w-full space-y-3">
              <AnswerRow
                label="Titre"
                truth={track.title}
                guess={lastAnswer.guessTitle}
                correct={lastAnswer.correctTitle}
                points={lastAnswer.titlePoints ?? 0}
              />
              {artistGiven ? (
                <p className="rounded-lg border border-[color:var(--border)] px-3 py-2 text-sm text-[color:var(--muted)]">
                  Artiste :{" "}
                  <span className="font-semibold text-[color:var(--foreground)]">
                    {track.artist}
                  </span>{" "}
                  · indice, aucun point pour l’artiste
                </p>
              ) : (
                <AnswerRow
                  label="Artiste"
                  truth={track.artist}
                  guess={lastAnswer.guessArtist}
                  correct={lastAnswer.correctArtist}
                  points={lastAnswer.artistPoints ?? 0}
                />
              )}

              <DeezerTrackLink deezerTrackId={track.deezerTrackId} />

              <div className="flex items-center justify-between pt-1">
                <motion.p
                  className="font-bold text-lg"
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 18, delay: 0.08 }}
                  style={{ color: lastAnswer.points > 0 ? "#4ade80" : "#f87171" }}
                >
                  +{lastAnswer.points} pt{lastAnswer.points !== 1 ? "s" : ""}
                  {lastAnswer.timeMs ? (
                    <span className="text-sm font-normal text-[color:var(--muted)] ml-2">
                      en {(lastAnswer.timeMs / 1000).toFixed(1)}s
                    </span>
                  ) : null}
                </motion.p>
                <motion.button
                  type="button"
                  onClick={goNext}
                  className="btn-primary"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.93 }}
                >
                  {idx + 1 >= tracks.length ? "Voir les résultats →" : "Suivant →"}
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </div>

      <DeezerAttribution compact className="justify-center" />
    </div>
  );
}
