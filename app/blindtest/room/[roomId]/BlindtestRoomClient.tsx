"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import {
  Users,
  Copy,
  Check,
  X,
  AlertTriangle,
  Trophy,
  Loader2,
  Play,
  Pause,
  SkipForward,
  Swords,
  ArrowRight,
  Music,
  Download,
  Share2,
} from "lucide-react";
import Link from "next/link";
import DeezerAttribution from "@/components/DeezerAttribution";
import DeezerTrackLink from "@/components/DeezerTrackLink";
import { fetchTrackPreview } from "@/lib/deezer-preview-client";
import type {
  BlindtestRoomSnapshot,
  BlindtestRoomBroadcastPayload,
  BlindtestParticipant,
} from "@/lib/blindtest-room";
import type { BlindtestAnswer } from "@/components/BlindtestGame";
import { POINTS_TITLE_MAX, POINTS_ARTIST_MAX } from "@/components/BlindtestGame";
import ChallengeOutcomeFx from "@/components/ChallengeOutcomeFx";
import RoomChat from "@/components/RoomChat";
import { downloadNodeAsPng } from "@/lib/download-png";
import {
  joinRoom,
  startGame,
  submitAnswer,
  nextTrack,
  revealBlindtestRound,
  rematch,
  refreshRoomState,
  fetchBlindtestLeaderboard,
} from "./actions";
import type { GlobalLeaderboard } from "@/lib/blindtest-leaderboard";
import { usePreviewVolume } from "@/lib/audio-volume";
import { BLINDTEST_AUTO_ADVANCE_MS, needsManualBlindtestReveal } from "@/lib/blindtest-settings";
import { isSingleArtistBlindtest } from "@/lib/blindtest-utils";

const PRESENCE_GRACE_SECONDS = 45;
// Must stay comfortably above the server heartbeat interval (~10s) + poll
// delay (~2.5s) to avoid false "déconnecté" warnings.
const PRESENCE_WARNING_SECONDS = 20;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function isOnline(lastSeenAt: string | null, now: number): boolean {
  if (!lastSeenAt) return false;
  const ts = Date.parse(lastSeenAt);
  if (Number.isNaN(ts)) return false;
  return now - ts <= PRESENCE_GRACE_SECONDS * 1000;
}

function answeredOn(p: BlindtestParticipant, position: number): boolean {
  return p.answers.some((a) => a.position === position);
}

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

function ParticipantStatus({
  p,
  answered,
  online,
  isHost,
}: {
  p: BlindtestParticipant;
  answered: boolean;
  online: boolean;
  isHost: boolean;
}) {
  return (
    <div
      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm"
      style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
    >
      {answered ? (
        <Check size={14} className="text-green-400 shrink-0" />
      ) : (
        <Loader2 size={14} className="animate-spin text-[color:var(--muted)] shrink-0" />
      )}
      <span className={`font-medium ${online ? "" : "opacity-60"}`}>
        {p.username}
        {isHost ? (
          <span className="ml-1 text-[10px] uppercase tracking-wider text-[color:var(--muted)]">
            (hôte)
          </span>
        ) : null}
      </span>
      <span className="text-[color:var(--muted)] text-xs ml-auto">
        {answered ? "a répondu" : online ? "en cours…" : "déconnecté"}
      </span>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function BlindtestRoomClient({
  initialRoom,
  userId,
  username,
}: {
  initialRoom: BlindtestRoomSnapshot;
  userId: string;
  username: string;
}) {
  const [room, setRoom] = useState(initialRoom);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [waitingRematch, setWaitingRematch] = useState(false);

  // Per-track local state
  type Phase = "loading" | "playing" | "revealed";
  const [phase, setPhase] = useState<Phase>("loading");
  const [guessTitle, setGuessTitle] = useState("");
  const [guessArtist, setGuessArtist] = useState("");
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [leaderboard, setLeaderboard] = useState<GlobalLeaderboard | null>(null);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const freshUrlRef = useRef("");
  const titleInputRef = useRef<HTMLInputElement>(null);
  const exportRef = useRef<HTMLDivElement | null>(null);
  const { volume } = usePreviewVolume();

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = volume;
  }, [volume]);

  // Refs to avoid stale closures
  const guessRef = useRef({ title: "", artist: "" });
  const phaseRef = useRef<Phase>("loading");
  const roomRef = useRef(room);

  useEffect(() => {
    guessRef.current = { title: guessTitle, artist: guessArtist };
  }, [guessTitle, guessArtist]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  useEffect(() => {
    return () => {
      if (!audioRef.current) return;
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current.load();
      audioRef.current = null;
    };
  }, []);

  const isHost = userId === room.hostId;
  const me = useMemo(
    () => room.participants.find((p) => p.playerId === userId) ?? null,
    [room.participants, userId],
  );
  const isParticipant = me !== null;
  const isSpectator = !isParticipant;

  const others = useMemo(
    () => room.participants.filter((p) => p.playerId !== userId),
    [room.participants, userId],
  );

  const myAnswers: BlindtestAnswer[] = me?.answers ?? [];
  const myScore = me?.score ?? 0;

  const hasSubmittedThisTrack = myAnswers.some((a) => a.position === room.currentTrack);
  const allOthersAnswered = others.every((o) => answeredOn(o, room.currentTrack));
  const everyoneAnsweredThisTrack = hasSubmittedThisTrack && allOthersAnswered;
  const myLastAnswer = myAnswers.find((a) => a.position === room.currentTrack) ?? null;

  // Count at-risk (disconnected) participants to show a single warning.
  const disconnectedParticipants = useMemo(() => {
    if (room.status !== "playing" && room.status !== "waiting") return [];
    return room.participants.filter((p) => {
      if (p.playerId === userId) return false;
      if (!p.lastSeenAt) return true;
      const ts = Date.parse(p.lastSeenAt);
      if (Number.isNaN(ts)) return true;
      const elapsed = Math.floor((now - ts) / 1000);
      return elapsed >= PRESENCE_WARNING_SECONDS;
    });
  }, [now, room.participants, room.status, userId]);

  const settings = room.blindtest.settings;
  const { listenSeconds, revealSeconds, autoAdvance, hint } = settings;
  const deadline = Date.parse(room.trackStartedAt ?? room.updatedAt) + listenSeconds * 1000;
  const timeLeft =
    room.status === "playing"
      ? Math.max(0, Math.min(listenSeconds, Math.ceil((deadline - now) / 1000)))
      : listenSeconds;
  const revealAt = deadline + revealSeconds * 1000;
  const manualReveal = needsManualBlindtestReveal(settings);
  const canReveal = manualReveal
    ? Boolean(room.revealedAt)
    : revealSeconds === 0 || now >= revealAt;
  const roundReady = everyoneAnsweredThisTrack || timeLeft === 0;
  const canAdvance = canReveal && roundReady;

  // ── Supabase realtime ──────────────────────────────────────────────────────
  const broadcastSync = useCallback(async (payload: BlindtestRoomBroadcastPayload) => {
    if (!channelRef.current) return;
    await channelRef.current.send({
      type: "broadcast",
      event: "room-sync",
      payload,
    });
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`blindtest:room:${initialRoom.id}`);
    channelRef.current = channel;

    channel
      .on("broadcast", { event: "room-sync" }, (msg) => {
        const sync = msg.payload as BlindtestRoomBroadcastPayload;
        setRoom(sync.room);
        setNow(Date.now());

        const prevTrack = roomRef.current.currentTrack;
        const ev = sync.event;
        if (
          sync.room.currentTrack !== prevTrack ||
          ev?.type === "game-start" ||
          ev?.type === "rematch"
        ) {
          setPhase("loading");
          setGuessTitle("");
          setGuessArtist("");
          audioRef.current?.pause();
          freshUrlRef.current = "";
        }
      })
      .subscribe();

    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [initialRoom.id]);

  // Poll DB as a safety net — broadcast alone is not always delivered to every tab.
  useEffect(() => {
    if (room.status !== "waiting" && room.status !== "playing") return;

    const pull = () => {
      void refreshRoomState(initialRoom.id).then((r) => {
        if (!r.ok) return;
        const cur = roomRef.current;
        const next = r.room;
        const sameParticipants =
          next.participants.length === cur.participants.length &&
          next.participants.every((p, i) => {
            const c = cur.participants[i];
            return (
              c &&
              c.playerId === p.playerId &&
              c.score === p.score &&
              c.answers.length === p.answers.length &&
              c.lastSeenAt === p.lastSeenAt
            );
          });
        if (
          next.status !== cur.status ||
          next.updatedAt !== cur.updatedAt ||
          next.currentTrack !== cur.currentTrack ||
          !sameParticipants
        ) {
          setRoom(next);
          setNow(Date.now());
        }
      });
    };

    pull();
    const id = window.setInterval(pull, 2500);
    return () => window.clearInterval(id);
  }, [room.status, initialRoom.id]);

  // ── Fetch fresh preview URL ────────────────────────────────────────────────
  useEffect(() => {
    if (room.status !== "playing") return;
    const track = room.blindtest.tracks[room.currentTrack];
    if (!track) return;

    freshUrlRef.current = "";
    audioRef.current?.pause();

    fetchTrackPreview(track.deezerTrackId)
      .then((preview) => {
        freshUrlRef.current = preview ?? "";
        setPhase("playing");
      })
      .catch(() => setPhase("playing"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.status, room.currentTrack]);

  const canListen = timeLeft > 0 && !hasSubmittedThisTrack;

  // ── Auto-play when phase becomes "playing" ─────────────────────────────────
  useEffect(() => {
    if (phase !== "playing" || !canListen) return;
    const url = freshUrlRef.current;
    if (!url) return;

    if (!audioRef.current) audioRef.current = new Audio();
    const a = audioRef.current;
    a.onended = () => setAudioPlaying(false);
    a.onpause = () => setAudioPlaying(false);
    a.pause();
    a.volume = volume;
    a.src = url;
    a.load();
    setAudioPlaying(true);
    a.play().catch(() => setAudioPlaying(false));

    return () => {
      a.pause();
    };
  }, [phase, volume, canListen]);

  // ── Timer tick ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (room.status !== "waiting" && room.status !== "playing") return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [room.status, room.currentTrack]);

  // ── Classement mondial (écran de fin) ──────────────────────────────────────
  // Le panneau de fin ne s'affiche que si status === "finished", donc inutile de
  // réinitialiser : on (re)charge simplement le classement à chaque entrée en fin.
  useEffect(() => {
    if (room.status !== "finished") return;
    let cancelled = false;
    void fetchBlindtestLeaderboard().then((res) => {
      if (cancelled || !res.ok) return;
      setLeaderboard(res.leaderboard);
    });
    return () => {
      cancelled = true;
    };
  }, [room.status, room.id]);

  // ── Server submit ──────────────────────────────────────────────────────────
  const doSubmit = useCallback(
    async (title: string, artist: string) => {
      if (phaseRef.current === "revealed") return;
      if (isSpectator) return;
      audioRef.current?.pause();
      setAudioPlaying(false);
      phaseRef.current = "revealed";
      setPhase("revealed");

      const r = roomRef.current;
      const result = await submitAnswer(r.id, r.currentTrack, title, artist);
      if (!result.ok) {
        setError(result.error);
        phaseRef.current = "playing";
        setPhase("playing");
        return;
      }
      setRoom(result.room);
      await broadcastSync({ room: result.room, event: result.event });
    },
    [isSpectator, broadcastSync],
  );

  // ── Auto-submit when timer hits 0 ─────────────────────────────────────────
  useEffect(() => {
    if (phase !== "playing" || timeLeft > 0 || hasSubmittedThisTrack) {
      return;
    }
    void doSubmit(guessRef.current.title, guessRef.current.artist);
  }, [timeLeft, phase, hasSubmittedThisTrack, room.currentTrack, doSubmit]);

  // ── Manual submit ──────────────────────────────────────────────────────────
  const handleSubmit = () => {
    if (phase !== "playing" || hasSubmittedThisTrack) return;
    void doSubmit(guessTitle, guessArtist);
  };

  async function handleReveal() {
    if (!isHost || !roundReady || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const result = await revealBlindtestRound(room.id, room.currentTrack);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setRoom(result.room);
      setNow(Date.now());
      await broadcastSync({ room: result.room, event: result.event });
    } catch {
      setError("Impossible d’afficher la réponse. Réessaie.");
    } finally {
      setSubmitting(false);
    }
  }

  const handleNextTrack = useCallback(async () => {
    if (!isHost || submitting || !canAdvance) return;
    setSubmitting(true);
    setError("");
    const result = await nextTrack(room.id, room.currentTrack);
    if (!result.ok) {
      setError(result.error ?? "Erreur");
      setSubmitting(false);
      return;
    }
    setRoom(result.room);
    setNow(Date.now());
    if (result.event.type !== "game-end") {
      setPhase("loading");
      setGuessTitle("");
      setGuessArtist("");
    }
    await broadcastSync({ room: result.room, event: result.event });
    setSubmitting(false);
  }, [isHost, submitting, canAdvance, room.id, room.currentTrack, broadcastSync]);

  useEffect(() => {
    if (
      !autoAdvance ||
      !isHost ||
      !canAdvance ||
      room.status !== "playing" ||
      !hasSubmittedThisTrack
    )
      return;
    const timeout = window.setTimeout(() => void handleNextTrack(), BLINDTEST_AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timeout);
  }, [autoAdvance, isHost, canAdvance, room.status, hasSubmittedThisTrack, handleNextTrack]);

  const handleJoin = async () => {
    setSubmitting(true);
    setError("");
    const result = await joinRoom(room.id);
    if (!result.ok) {
      setError(result.error ?? "Erreur");
    } else {
      setRoom(result.room);
      setNow(Date.now());
      await broadcastSync({ room: result.room, event: result.event });
    }
    setSubmitting(false);
  };

  // Auto-join when spectator has asked to wait for rematch and the room returns to waiting.
  useEffect(() => {
    if (!waitingRematch) return;
    if (room.status !== "waiting") return;
    if (isParticipant) return;
    let cancelled = false;
    (async () => {
      const result = await joinRoom(room.id);
      if (cancelled) return;
      if (result.ok) {
        setRoom(result.room);
        setNow(Date.now());
        await broadcastSync({ room: result.room, event: result.event });
        setWaitingRematch(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [waitingRematch, room.status, room.id, isParticipant, broadcastSync]);

  const handleStart = async () => {
    if (!isHost || submitting) return;
    setSubmitting(true);
    setError("");
    const result = await startGame(room.id);
    if (!result.ok) {
      setError(result.error ?? "Erreur");
    } else {
      setRoom(result.room);
      setNow(Date.now());
      await broadcastSync({ room: result.room, event: result.event });
    }
    setSubmitting(false);
  };

  const handleRematch = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError("");
    const result = await rematch(room.id);
    if (!result.ok) {
      setError(result.error ?? "Erreur");
    } else {
      setRoom(result.room);
      setNow(Date.now());
      await broadcastSync({ room: result.room, event: result.event });
    }
    setSubmitting(false);
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = async () => {
    if (!exportRef.current) return;
    setIsDownloading(true);
    try {
      await downloadNodeAsPng(exportRef.current, {
        filename: `blindtest-room-${room.id}-resultat.png`,
        backgroundColor: "var(--surface)",
      });
    } catch {
      alert("Impossible de générer le PNG pour le moment. Réessaie dans quelques secondes.");
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSaveAndShare = async () => {
    setSharing(true);
    try {
      const url = window.location.href;
      try {
        await navigator.clipboard.writeText(url);
        alert("Lien copié dans le presse-papiers !");
      } catch {
        window.prompt("Copie le lien :", url);
      }
    } finally {
      setSharing(false);
    }
  };

  const toggleAudio = () => {
    if (!canListen || !audioRef.current) return;
    if (audioPlaying) {
      audioRef.current.pause();
      setAudioPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setAudioPlaying(true);
    }
  };

  const timerProgress = ((listenSeconds - timeLeft) / listenSeconds) * 100;
  const track = room.blindtest.tracks[room.currentTrack];

  const singleArtistBlindtest = useMemo(
    () => isSingleArtistBlindtest(room.blindtest.tracks),
    [room.blindtest.tracks],
  );

  const sortedForScoreboard = useMemo(
    () =>
      [...room.participants].sort((a, b) =>
        a.playerId === room.hostId ? -1 : b.playerId === room.hostId ? 1 : 0,
      ),
    [room.participants, room.hostId],
  );

  // ── WAITING ────────────────────────────────────────────────────────────────
  const artistGiven = singleArtistBlindtest || hint === "artist";
  if (room.status === "waiting") {
    const canJoin = !isParticipant;
    const enoughPlayers = room.participants.length >= 2;

    return (
      <div className="space-y-6">
        <div className="card p-8 text-center">
          <Users size={48} className="mx-auto mb-4 text-[color:var(--accent)]" />
          <h2 className="text-xl font-bold">Blindtest multijoueur</h2>
          <p className="mt-1 text-sm text-[color:var(--muted)]">
            {room.blindtest.tracks.length} morceaux · {listenSeconds} secondes par morceau
            {singleArtistBlindtest ? (
              <>
                {" "}
                · un seul artiste : tu ne saisis que le <strong>titre</strong>
              </>
            ) : null}
          </p>
          <p className="mt-1 text-xs text-[color:var(--muted)]">
            Visibilité:{" "}
            {room.visibility === "public"
              ? "publique (Explorer + lien)"
              : "privée (lien uniquement)"}
          </p>
          <p className="mt-1 text-xs text-[color:var(--muted)]">
            {room.participants.length} joueur{room.participants.length > 1 ? "s" : ""} connecté
            {room.participants.length > 1 ? "s" : ""}
          </p>

          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button onClick={copyLink} className="btn-ghost">
              {copied ? (
                <>
                  <Check size={14} className="text-green-400" /> Lien copié !
                </>
              ) : (
                <>
                  <Copy size={14} /> Copier le lien d&apos;invitation
                </>
              )}
            </button>

            {canJoin && (
              <button onClick={handleJoin} disabled={submitting} className="btn-primary">
                {submitting ? <Loader2 size={14} className="animate-spin" /> : <Swords size={14} />}
                Rejoindre la partie
              </button>
            )}

            {isHost && (
              <button
                onClick={handleStart}
                disabled={submitting || !enoughPlayers}
                className="btn-primary"
                title={!enoughPlayers ? "Au moins 2 joueurs requis" : undefined}
              >
                {submitting ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                Lancer la partie
              </button>
            )}
          </div>

          {!isHost && isParticipant && (
            <p className="mt-4 text-[color:var(--muted)]">
              En attente que <strong>{room.hostName}</strong> lance la partie…
            </p>
          )}
          {!isHost && !isParticipant && (
            <p className="mt-4 text-sm text-[color:var(--muted)]">
              Tu peux rejoindre ou rester spectateur.
            </p>
          )}

          {disconnectedParticipants.length > 0 ? (
            <p className="mt-4 flex items-center justify-center gap-2 text-sm text-amber-300">
              <AlertTriangle size={14} />
              {disconnectedParticipants.length} joueur
              {disconnectedParticipants.length > 1 ? "s" : ""} déconnecté
              {disconnectedParticipants.length > 1 ? "s" : ""}.
            </p>
          ) : null}
        </div>

        {/* Players */}
        <div className="card p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-[color:var(--muted)]">
            Joueurs ({room.participants.length})
          </p>
          <div className="space-y-2">
            {sortedForScoreboard.map((p) => {
              const online = isOnline(p.lastSeenAt, now);
              const isThisHost = p.playerId === room.hostId;
              return (
                <div key={p.playerId} className="flex items-center gap-3">
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                    style={{
                      background: isThisHost ? "var(--accent-dim)" : "var(--surface-2)",
                      color: isThisHost ? "var(--accent)" : "var(--muted-strong)",
                    }}
                  >
                    {p.username[0]?.toUpperCase() ?? "?"}
                  </div>
                  <span className="font-medium">{p.username}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      online ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"
                    }`}
                  >
                    {online ? "Connecté" : "Déconnecté"}
                  </span>
                  {isThisHost ? (
                    <span className="ml-auto text-xs text-[color:var(--muted)]">Hôte</span>
                  ) : null}
                </div>
              );
            })}
            {room.participants.length === 1 ? (
              <div className="flex items-center gap-3 opacity-50">
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                  style={{ background: "var(--surface-2)" }}
                >
                  ?
                </div>
                <span className="text-[color:var(--muted)]">En attente d&apos;autres joueurs…</span>
              </div>
            ) : null}
          </div>
        </div>

        {error && <p className="text-center text-sm text-red-400">{error}</p>}

        <RoomChat channelKey="blindtest" roomId={room.id} userId={userId} username={username} />
      </div>
    );
  }

  // ── FINISHED ───────────────────────────────────────────────────────────────
  if (room.status === "finished") {
    const iWon = room.winnerId === userId;
    const isDraw = !room.winnerId;
    const outcome = isDraw ? "draw" : iWon ? "victory" : "defeat";

    const ranked = [...room.participants].sort((a, b) => b.score - a.score);
    const winnerName = room.winnerId
      ? (room.participants.find((p) => p.playerId === room.winnerId)?.username ?? "—")
      : null;

    // Temps de réponse moyen du joueur courant (pour l'affichage type "16.5s").
    const myTimedAnswers = myAnswers.filter((a) => typeof a.timeMs === "number");
    const myAvgTimeSec =
      myTimedAnswers.length > 0
        ? myTimedAnswers.reduce((s, a) => s + (a.timeMs ?? 0), 0) / myTimedAnswers.length / 1000
        : null;

    const meEntry = leaderboard?.me ?? null;
    const isNewRecord = meEntry !== null && myScore > 0 && myScore >= meEntry.bestScore;

    return (
      <div className="space-y-6">
        <ChallengeOutcomeFx outcome={outcome} />
        <div ref={exportRef} className="space-y-6">
          <div className="card p-8 text-center">
            <Trophy
              size={48}
              className={`mx-auto mb-4 ${iWon ? "text-yellow-400" : isDraw ? "text-blue-400" : "text-[color:var(--muted)]"}`}
            />
            <h2 className="text-2xl font-black">
              {isDraw ? "Égalité !" : iWon ? "Victoire ! 🔥" : `${winnerName} l'emporte`}
            </h2>
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {ranked.map((p, idx) => (
                <div
                  key={p.playerId}
                  className="rounded-xl p-4 text-center"
                  style={{
                    background: idx === 0 && !isDraw ? "var(--accent-dim)" : "var(--surface-2)",
                    border:
                      idx === 0 && !isDraw ? "1px solid var(--accent)" : "1px solid var(--border)",
                  }}
                >
                  <p className="text-3xl font-black">{p.score}</p>
                  <p className="mt-1 text-xs text-[color:var(--muted)] truncate">{p.username}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-wide text-[color:var(--muted)]">
                    #{idx + 1}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Classement mondial */}
          <div className="card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-bold">
                <Trophy size={16} className="text-yellow-400" /> Classement mondial
              </h3>
              {leaderboard ? (
                <span className="text-xs text-[color:var(--muted)]">
                  {leaderboard.totalPlayers} joueur
                  {leaderboard.totalPlayers > 1 ? "s" : ""}
                </span>
              ) : null}
            </div>

            {/* Récap perso : score de la partie, record, rang */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl p-3" style={{ background: "var(--surface-2)" }}>
                <p className="text-2xl font-black tabular-nums">{myScore}</p>
                <p className="mt-1 text-[10px] uppercase tracking-wide text-[color:var(--muted)]">
                  Cette partie
                </p>
              </div>
              <div className="rounded-xl p-3" style={{ background: "var(--surface-2)" }}>
                <p className="text-2xl font-black tabular-nums">
                  {meEntry ? meEntry.bestScore : myScore}
                </p>
                <p className="mt-1 text-[10px] uppercase tracking-wide text-[color:var(--muted)]">
                  Record
                </p>
              </div>
              <div className="rounded-xl p-3" style={{ background: "var(--surface-2)" }}>
                <p className="text-2xl font-black tabular-nums">
                  {meEntry ? `#${meEntry.rank}` : "—"}
                </p>
                <p className="mt-1 text-[10px] uppercase tracking-wide text-[color:var(--muted)]">
                  {myAvgTimeSec !== null ? `${myAvgTimeSec.toFixed(1)}s de moy.` : "Rang"}
                </p>
              </div>
            </div>

            {isNewRecord ? (
              <p className="flex items-center justify-center gap-2 rounded-xl border border-yellow-500/40 bg-yellow-500/10 px-3 py-2 text-sm font-semibold text-yellow-300">
                <Trophy size={14} /> Nouveau record personnel !
              </p>
            ) : null}

            {/* Top joueurs */}
            {leaderboard && leaderboard.top.length > 0 ? (
              <div className="space-y-1">
                {leaderboard.top.map((entry) => {
                  const isMe = entry.playerId === userId;
                  return (
                    <div
                      key={entry.playerId}
                      className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm"
                      style={{
                        background: isMe ? "var(--accent-dim)" : "var(--surface-2)",
                        border: isMe ? "1px solid var(--accent)" : "1px solid transparent",
                      }}
                    >
                      <span className="w-8 shrink-0 font-bold tabular-nums text-[color:var(--muted)]">
                        #{entry.rank}
                      </span>
                      <span className={`flex-1 truncate ${isMe ? "font-bold" : "font-medium"}`}>
                        {entry.username}
                        {isMe ? " (vous)" : ""}
                      </span>
                      <span className="shrink-0 font-bold tabular-nums">{entry.bestScore}</span>
                    </div>
                  );
                })}

                {/* Ligne du joueur s'il est hors du top affiché */}
                {meEntry && !leaderboard.top.some((e) => e.playerId === userId) ? (
                  <div
                    className="mt-2 flex items-center gap-3 rounded-lg px-3 py-2 text-sm"
                    style={{
                      background: "var(--accent-dim)",
                      border: "1px solid var(--accent)",
                    }}
                  >
                    <span className="w-8 shrink-0 font-bold tabular-nums text-[color:var(--muted)]">
                      #{meEntry.rank}
                    </span>
                    <span className="flex-1 truncate font-bold">{meEntry.username} (vous)</span>
                    <span className="shrink-0 font-bold tabular-nums">{meEntry.bestScore}</span>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-center text-xs text-[color:var(--muted)]">
                Chargement du classement…
              </p>
            )}
          </div>

          {/* Track-by-track recap */}
          <div className="card p-6 space-y-4">
            <h3 className="font-bold">Morceau par morceau</h3>
            {room.blindtest.tracks.map((t) => (
              <div
                key={t.position}
                className="rounded-xl p-3 space-y-2"
                style={{ background: "var(--surface-2)" }}
              >
                <div className="flex items-center gap-3">
                  {t.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={t.coverUrl}
                      alt=""
                      className="h-10 w-10 rounded-lg object-cover shrink-0"
                    />
                  ) : (
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl"
                      style={{ background: "var(--surface)" }}
                    >
                      🎵
                    </div>
                  )}
                  <div>
                    <p className="font-semibold text-sm">{t.title}</p>
                    <p className="text-xs text-[color:var(--muted)]">{t.artist}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  {room.participants.map((p) => {
                    const a = p.answers.find((x) => x.position === t.position);
                    return (
                      <div key={p.playerId}>
                        <p className="font-semibold mb-1 truncate">{p.username}</p>
                        {a ? (
                          <>
                            <span
                              className={`inline-flex items-center gap-1 ${a.correctTitle ? "text-green-400" : "text-red-400"}`}
                            >
                              {a.correctTitle ? <Check size={10} /> : <X size={10} />} Titre
                            </span>
                            {!artistGiven && (
                              <>
                                <span className="mx-1 text-[color:var(--muted)]">·</span>
                                <span
                                  className={`inline-flex items-center gap-1 ${a.correctArtist ? "text-green-400" : "text-red-400"}`}
                                >
                                  {a.correctArtist ? <Check size={10} /> : <X size={10} />} Artiste
                                </span>
                              </>
                            )}
                            <span className="ml-1 font-bold">+{a.points} pts</span>
                          </>
                        ) : (
                          <span className="text-[color:var(--muted)]">—</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="no-export flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleDownload}
            disabled={isDownloading}
            className="btn-ghost flex-1 justify-center disabled:opacity-50"
          >
            <Download size={16} />
            {isDownloading ? "Génération…" : "Enregistrer en PNG"}
          </button>
          <button
            type="button"
            onClick={handleSaveAndShare}
            disabled={sharing}
            className="btn-primary flex-1 justify-center disabled:opacity-50"
          >
            <Share2 size={16} />
            {sharing ? "…" : "Sauvegarder et partager"}
          </button>
          {isParticipant && (
            <button
              onClick={handleRematch}
              disabled={submitting}
              className="btn-primary flex-1 justify-center"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Swords size={16} />}
              Rejouer
            </button>
          )}
          {isSpectator && (
            <button
              type="button"
              onClick={() => setWaitingRematch((v) => !v)}
              className={
                waitingRematch
                  ? "btn-primary flex-1 justify-center"
                  : "btn-ghost flex-1 justify-center"
              }
            >
              {waitingRematch ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  En attente de la revanche…
                </>
              ) : (
                <>
                  <Swords size={16} />
                  Attendre la revanche
                </>
              )}
            </button>
          )}
          <Link href={`/blindtest/${room.blindtestId}`} className="btn-ghost flex-1 justify-center">
            <ArrowRight size={16} /> Mode solo
          </Link>
        </div>

        {error && <p className="text-center text-sm text-red-400">{error}</p>}

        <RoomChat channelKey="blindtest" roomId={room.id} userId={userId} username={username} />
      </div>
    );
  }

  // ── PLAYING ────────────────────────────────────────────────────────────────
  if (!track) return null;

  const trackCount = room.blindtest.tracks.length;
  const isLastTrack = room.currentTrack + 1 >= trackCount;

  return (
    <div className="space-y-4">
      {/* Scoreboard */}
      <div className="card px-4 py-2 text-sm">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-widest text-[color:var(--muted)]">
            Scores
          </span>
          <span className="text-xs text-[color:var(--muted)]">
            Morceau {room.currentTrack + 1}/{trackCount}
          </span>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {sortedForScoreboard.map((p) => {
            const isMe = p.playerId === userId;
            return (
              <span
                key={p.playerId}
                className={`font-semibold ${isMe ? "text-[color:var(--accent)]" : ""}`}
              >
                {p.username}: {p.score}
              </span>
            );
          })}
        </div>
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

        {phase === "playing" && !hasSubmittedThisTrack && !isSpectator && (
          <div className="flex flex-col md:flex-row gap-8 items-center">
            {/* Hidden cover */}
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
                <Music size={32} className="text-white/60" />
                <span
                  className={`text-2xl font-black tabular-nums ${
                    timeLeft <= 7 ? "text-red-400 animate-pulse" : "text-white"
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
                  onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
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
                    onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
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
                <button type="button" onClick={handleSubmit} className="btn-primary flex-1">
                  Valider
                </button>
                <button type="button" onClick={handleSubmit} className="btn-ghost" title="Passer">
                  <SkipForward size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        {hasSubmittedThisTrack && !canReveal && (
          <div className="grid justify-items-center gap-4 py-12 text-center">
            <p role="status">
              {manualReveal
                ? isHost
                  ? "Réponse enregistrée."
                  : "Réponse enregistrée. L’hôte affichera la réponse."
                : `Réponse enregistrée. Révélation dans ${Math.max(1, Math.ceil((revealAt - now) / 1000))} s.`}
            </p>
            {manualReveal && isHost && (
              <button
                className="btn-primary"
                type="button"
                disabled={!roundReady || submitting}
                onClick={() => void handleReveal()}
              >
                Afficher la réponse
              </button>
            )}
          </div>
        )}
        {/* After submitting but waiting for opponents / host to advance */}
        {(phase === "revealed" || hasSubmittedThisTrack) && myLastAnswer && canReveal && (
          <div className="flex flex-col md:flex-row gap-8 items-start">
            {/* Revealed cover */}
            <div className="h-44 w-44 shrink-0 rounded-xl overflow-hidden bg-[color:var(--surface-2)]">
              {track.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={track.coverUrl} alt="" className="h-full w-full object-cover shadow-lg" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-4xl">🎵</div>
              )}
            </div>

            <div className="flex-1 w-full space-y-3">
              <AnswerRow
                label="Titre"
                truth={track.title}
                guess={myLastAnswer.guessTitle}
                correct={myLastAnswer.correctTitle}
                points={myLastAnswer.titlePoints ?? 0}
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
                  guess={myLastAnswer.guessArtist}
                  correct={myLastAnswer.correctArtist}
                  points={myLastAnswer.artistPoints ?? 0}
                />
              )}

              <DeezerTrackLink deezerTrackId={track.deezerTrackId} />

              <div className="flex items-center justify-between pt-1">
                <p className="font-bold text-lg">
                  +{myLastAnswer.points} pt{myLastAnswer.points !== 1 ? "s" : ""}
                  {myLastAnswer.timeMs ? (
                    <span className="ml-2 text-sm font-normal text-[color:var(--muted)]">
                      en {(myLastAnswer.timeMs / 1000).toFixed(1)}s · Score : {myScore}
                    </span>
                  ) : (
                    <span className="ml-2 text-sm font-normal text-[color:var(--muted)]">
                      Score : {myScore}
                    </span>
                  )}
                </p>
                {isHost && (
                  <button
                    type="button"
                    onClick={handleNextTrack}
                    disabled={submitting || !canAdvance}
                    className="btn-primary"
                    title={!canAdvance ? `Encore ${timeLeft}s…` : ""}
                  >
                    {submitting ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : isLastTrack ? (
                      "Voir les résultats →"
                    ) : (
                      "Suivant →"
                    )}
                  </button>
                )}
                {!isHost && isParticipant && (
                  <p className="text-sm text-[color:var(--muted)]">
                    En attente de <strong>{room.hostName}</strong>…
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Spectator view while the round is in progress */}
        {phase === "playing" && isSpectator && !(canReveal && roundReady) && (
          <div className="flex flex-col md:flex-row gap-8 items-center">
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
                <Music size={32} className="text-white/60" />
                <span
                  className={`text-2xl font-black tabular-nums ${
                    timeLeft <= 7 ? "text-red-400 animate-pulse" : "text-white"
                  }`}
                >
                  {timeLeft}s
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--accent)]">
                Mode spectateur
              </p>
              <p className="text-sm text-[color:var(--muted)]">
                Tu observes la partie en cours. Tu pourras rejoindre lors de la prochaine revanche.
              </p>
              <p className="text-xs text-[color:var(--muted)]">
                Morceau {room.currentTrack + 1}/{trackCount}
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setWaitingRematch((v) => !v)}
                  className={waitingRematch ? "btn-primary" : "btn-ghost"}
                >
                  {waitingRematch ? (
                    <>
                      <Check size={14} className="text-green-400" />
                      Prêt·e pour la prochaine manche
                    </>
                  ) : (
                    <>
                      <Swords size={14} />
                      Prêt·e pour la prochaine manche ?
                    </>
                  )}
                </button>
                {waitingRematch ? (
                  <p className="mt-2 text-[11px] text-[color:var(--muted)]">
                    Tu rejoindras automatiquement à la fin de la partie.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {isSpectator && canReveal && roundReady && (
          <div className="flex flex-col items-center gap-3 py-10">
            <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--accent)]">
              Mode spectateur
            </p>
            <p className="text-center font-bold">
              {track.title} · {track.artist}
            </p>
          </div>
        )}
      </div>

      <DeezerAttribution compact className="justify-center" />

      {/* Participants status */}
      {others.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {others.map((p) => (
            <ParticipantStatus
              key={p.playerId}
              p={p}
              answered={answeredOn(p, room.currentTrack)}
              online={isOnline(p.lastSeenAt, now)}
              isHost={p.playerId === room.hostId}
            />
          ))}
        </div>
      )}

      {disconnectedParticipants.length > 0 ? (
        <p className="flex items-center justify-center gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          <AlertTriangle size={14} />
          {disconnectedParticipants.length} joueur
          {disconnectedParticipants.length > 1 ? "s" : ""} déconnecté
          {disconnectedParticipants.length > 1 ? "s" : ""}.
        </p>
      ) : null}

      {/* Host: timer + next track hint */}
      {isHost && phase === "revealed" && !everyoneAnsweredThisTrack && timeLeft > 0 && (
        <p className="text-center text-sm text-[color:var(--muted)]">
          Encore {timeLeft}s pour répondre…
        </p>
      )}

      {error && <p className="text-center text-sm text-red-400">{error}</p>}

      <RoomChat channelKey="blindtest" roomId={room.id} userId={userId} username={username} />
    </div>
  );
}
