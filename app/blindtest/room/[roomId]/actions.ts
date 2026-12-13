"use server";

import { needsManualBlindtestReveal, readBlindtestSettings } from "@/lib/blindtest-settings";
import prisma from "@/lib/prisma";
import { resolvePlayerIdentity } from "@/lib/guest";
import {
  computeWinner,
  findParticipant,
  getBlindtestRoomSnapshot,
  isCorrect,
  isSingleArtistBlindtest,
  normalizeParticipants,
  scoreAnswer,
  toBlindtestRoomSnapshot,
} from "@/lib/blindtest-room";
import { getGlobalLeaderboard, recordGameScores } from "@/lib/blindtest-leaderboard";
import type { GlobalLeaderboard } from "@/lib/blindtest-leaderboard";
import type { BlindtestParticipant, BlindtestRoomEvent } from "@/lib/blindtest-room";
import type { BlindtestAnswer } from "@/components/BlindtestGame";
import type { Prisma } from "@prisma/client";

const PRESENCE_HEARTBEAT_MIN_SECONDS = 10;
const BLINDTEST_ROOM_PARTICIPANTS_UNAVAILABLE =
  "Room multijoueur indisponible sur ce schéma de base de données (champ participants manquant).";

function modelHasField(modelName: string, fieldName: string): boolean {
  const runtime = (
    prisma as unknown as {
      _runtimeDataModel?: {
        models?: Record<string, { fields?: Array<{ name: string }> }>;
      };
    }
  )._runtimeDataModel;
  const model = runtime?.models?.[modelName];
  if (!model?.fields) return false;
  return model.fields.some((f) => f.name === fieldName);
}

const hasBlindtestRoomParticipants = modelHasField("BlindtestRoom", "participants");

// ─── Auth helper ──────────────────────────────────────────────────────────────

async function requirePlayer() {
  try {
    const identity = await resolvePlayerIdentity();
    return { id: identity.playerId };
  } catch {
    return null;
  }
}

// ─── Presence heartbeat ──────────────────────────────────────────────────────

function shouldHeartbeat(lastSeenAt: string | null, nowMs: number) {
  if (!lastSeenAt) return true;
  const ts = Date.parse(lastSeenAt);
  if (Number.isNaN(ts)) return true;
  return nowMs - ts >= PRESENCE_HEARTBEAT_MIN_SECONDS * 1000;
}

async function touchPresence(roomId: string, playerId: string) {
  if (!hasBlindtestRoomParticipants) return;

  const room = await prisma.blindtestRoom.findUnique({
    where: { id: roomId },
    select: { id: true, participants: true, status: true },
  });
  if (!room || room.status === "finished") return;

  const participants = normalizeParticipants(room.participants);
  const me = findParticipant(participants, playerId);
  if (!me) return;

  const nowMs = Date.now();
  if (!shouldHeartbeat(me.lastSeenAt, nowMs)) return;

  const updated = participants.map((p) =>
    p.playerId === playerId ? { ...p, lastSeenAt: new Date().toISOString() } : p,
  );
  // Raw update so updated_at does not bump and polling loops don't flicker.
  const json = JSON.stringify(updated);
  await prisma.$executeRaw`UPDATE blindtest_rooms SET participants = ${json}::jsonb WHERE id = ${room.id}::uuid AND participants = ${JSON.stringify(room.participants)}::jsonb`;
}

// ─── Response builder ────────────────────────────────────────────────────────

async function buildResponse(roomId: string, event: BlindtestRoomEvent) {
  const room = await getBlindtestRoomSnapshot(roomId);
  if (!room) return { ok: false as const, error: "Room introuvable" };
  return { ok: true as const, room, event };
}

/** Classement mondial multijoueur pour l'écran de fin de partie. */
export async function fetchBlindtestLeaderboard(): Promise<
  { ok: true; leaderboard: GlobalLeaderboard } | { ok: false }
> {
  const user = await requirePlayer();
  try {
    const leaderboard = await getGlobalLeaderboard(user?.id ?? null);
    return { ok: true as const, leaderboard };
  } catch {
    return { ok: false as const };
  }
}

/** Re-fetch room from DB — fallback when Realtime broadcast does not reach every client. */
export async function refreshRoomState(roomId: string) {
  const user = await requirePlayer();
  if (!user) return { ok: false as const, error: "Non authentifié" };

  await touchPresence(roomId, user.id);
  const room = await prisma.blindtestRoom.findUnique({
    where: { id: roomId },
    include: {
      blindtest: {
        select: {
          id: true,
          title: true,
          settings: true,
          tracks: { orderBy: { position: "asc" } },
        },
      },
      host: { select: { id: true, username: true } },
    },
  });
  if (!room) return { ok: false as const, error: "Room introuvable" };
  return { ok: true as const, room: toBlindtestRoomSnapshot(room) };
}

// ─── Actions ─────────────────────────────────────────────────────────────────

export async function joinRoom(roomId: string) {
  if (!hasBlindtestRoomParticipants) {
    return { ok: false as const, error: BLINDTEST_ROOM_PARTICIPANTS_UNAVAILABLE };
  }

  const user = await requirePlayer();
  if (!user) return { ok: false as const, error: "Non authentifié" };

  const room = await prisma.blindtestRoom.findUnique({ where: { id: roomId } });
  if (!room) return { ok: false as const, error: "Room introuvable" };
  if (room.status !== "waiting") return { ok: false as const, error: "Partie déjà commencée" };

  const participants = normalizeParticipants(room.participants);
  if (findParticipant(participants, user.id)) {
    // Already joined — idempotent.
    const snap = await getBlindtestRoomSnapshot(roomId);
    if (!snap) return { ok: false as const, error: "Room introuvable" };
    return {
      ok: true as const,
      room: snap,
      event: {
        type: "player-joined" as const,
        playerId: user.id,
        username: findParticipant(snap.participants, user.id)?.username ?? "Joueur",
      },
    };
  }

  const profile = await prisma.profile.findUnique({
    where: { id: user.id },
    select: { username: true },
  });
  const username = profile?.username ?? "Joueur";

  const nowIso = new Date().toISOString();
  const newParticipant: BlindtestParticipant = {
    playerId: user.id,
    username,
    score: 0,
    answers: [],
    lastSeenAt: nowIso,
    joinedAt: nowIso,
  };

  const updated = [...participants, newParticipant];
  await prisma.blindtestRoom.update({
    where: { id: roomId },
    data: { participants: updated as unknown as Prisma.JsonArray },
  });

  return buildResponse(roomId, {
    type: "player-joined",
    playerId: user.id,
    username,
  });
}

export async function leaveRoom(roomId: string) {
  if (!hasBlindtestRoomParticipants) {
    return { ok: false as const, error: BLINDTEST_ROOM_PARTICIPANTS_UNAVAILABLE };
  }

  const user = await requirePlayer();
  if (!user) return { ok: false as const, error: "Non authentifié" };

  const room = await prisma.blindtestRoom.findUnique({ where: { id: roomId } });
  if (!room) return { ok: false as const, error: "Room introuvable" };
  if (room.status !== "waiting") return { ok: false as const, error: "Partie commencée" };
  if (room.hostId === user.id) return { ok: false as const, error: "L'hôte ne peut pas quitter" };

  const participants = normalizeParticipants(room.participants);
  const updated = participants.filter((p) => p.playerId !== user.id);
  if (updated.length === participants.length) {
    return buildResponse(roomId, { type: "player-left", playerId: user.id });
  }
  await prisma.blindtestRoom.update({
    where: { id: roomId },
    data: { participants: updated as unknown as Prisma.JsonArray },
  });
  return buildResponse(roomId, { type: "player-left", playerId: user.id });
}

export async function startGame(roomId: string) {
  if (!hasBlindtestRoomParticipants) {
    return { ok: false as const, error: BLINDTEST_ROOM_PARTICIPANTS_UNAVAILABLE };
  }

  const user = await requirePlayer();
  if (!user) return { ok: false as const, error: "Non authentifié" };

  const room = await prisma.blindtestRoom.findUnique({ where: { id: roomId } });
  if (!room) return { ok: false as const, error: "Room introuvable" };
  if (room.hostId !== user.id)
    return { ok: false as const, error: "Seul l'hôte peut lancer la partie" };
  if (room.status !== "waiting") return { ok: false as const, error: "Partie déjà en cours" };

  const participants = normalizeParticipants(room.participants);
  if (participants.length < 2) {
    return { ok: false as const, error: "Au moins 2 joueurs requis" };
  }

  const nowIso = new Date().toISOString();
  const reset = participants.map((p) => ({
    ...p,
    score: 0,
    answers: [],
    lastSeenAt: nowIso,
  }));

  await prisma.blindtestRoom.update({
    where: { id: roomId },
    data: {
      status: "playing",
      currentTrack: 0,
      winnerId: null,
      trackStartedAt: new Date(),
      revealedAt: null,
      participants: reset as unknown as Prisma.JsonArray,
    },
  });

  return buildResponse(roomId, { type: "game-start" });
}

export async function submitAnswer(
  roomId: string,
  position: number,
  guessTitle: string,
  guessArtist: string,
) {
  if (!hasBlindtestRoomParticipants) {
    return { ok: false as const, error: BLINDTEST_ROOM_PARTICIPANTS_UNAVAILABLE };
  }

  const user = await requirePlayer();
  if (!user) return { ok: false as const, error: "Non authentifié" };

  for (let attempt = 0; attempt < 8; attempt++) {
    const room = await prisma.blindtestRoom.findUnique({
      where: { id: roomId },
      include: {
        blindtest: { include: { tracks: { orderBy: { position: "asc" } } } },
      },
    });
    if (!room) return { ok: false as const, error: "Room introuvable" };
    if (room.status !== "playing") return { ok: false as const, error: "Partie non en cours" };
    if (room.currentTrack !== position) return { ok: false as const, error: "Position incorrecte" };

    const participants = normalizeParticipants(room.participants);
    const me = findParticipant(participants, user.id);
    if (!me) return { ok: false as const, error: "Tu n'es pas dans cette room" };

    if (me.answers.some((a) => a.position === position)) {
      return buildResponse(roomId, { type: "answer-submitted", playerId: user.id });
    }

    const track = room.blindtest.tracks.find((t) => t.position === position);
    if (!track) return { ok: false as const, error: "Morceau introuvable" };

    const settings = readBlindtestSettings(room.blindtest.settings);
    const singleArtistMode =
      settings.hint === "artist" || isSingleArtistBlindtest(room.blindtest.tracks);
    const correctTitle = isCorrect(guessTitle, track.title);
    const correctArtist = singleArtistMode ? true : isCorrect(guessArtist, track.artist);

    // Rapidité mesurée côté serveur depuis le démarrage du morceau (autorité).
    const startedAtMs = room.trackStartedAt ? room.trackStartedAt.getTime() : Date.now();
    const timeMs = Math.max(0, Date.now() - startedAtMs);
    // En mode artiste unique l'artiste ne rapporte aucun point : seul le titre est scoré.
    const { points, titlePoints, artistPoints } = scoreAnswer(
      correctTitle,
      singleArtistMode ? false : correctArtist,
      timeMs,
      settings.listenSeconds,
    );

    const answer: BlindtestAnswer = {
      position,
      guessTitle,
      guessArtist: singleArtistMode ? track.artist : guessArtist,
      correctTitle,
      correctArtist,
      points,
      titlePoints,
      artistPoints,
      timeMs,
      trueTitle: track.title,
      trueArtist: track.artist,
      coverUrl: track.coverUrl ?? null,
    };

    const updated = participants.map((p) =>
      p.playerId === user.id
        ? {
            ...p,
            answers: [...p.answers, answer],
            score: p.score + points,
            lastSeenAt: new Date().toISOString(),
          }
        : p,
    );

    const saved = await prisma.blindtestRoom.updateMany({
      where: {
        id: roomId,
        status: "playing",
        currentTrack: position,
        participants: { equals: room.participants as Prisma.JsonArray },
      },
      data: { participants: updated as unknown as Prisma.JsonArray },
    });

    if (saved.count) return buildResponse(roomId, { type: "answer-submitted", playerId: user.id });
  }
  return { ok: false as const, error: "Réessaie de valider ta réponse." };
}

export async function revealBlindtestRound(roomId: string, position: number) {
  const user = await requirePlayer();
  if (!user) return { ok: false as const, error: "Non authentifié" };
  const room = await prisma.blindtestRoom.findUnique({
    where: { id: roomId },
    include: { blindtest: { select: { settings: true } } },
  });
  if (
    !room ||
    room.hostId !== user.id ||
    room.status !== "playing" ||
    room.currentTrack !== position
  ) {
    return { ok: false as const, error: "Cette manche ne peut pas être révélée" };
  }
  if (room.revealedAt) return buildResponse(roomId, { type: "round-revealed" });
  const settings = readBlindtestSettings(room.blindtest.settings);
  const startedAt = room.trackStartedAt ?? room.updatedAt;
  const everyoneAnswered = normalizeParticipants(room.participants).every((participant) =>
    participant.answers.some((answer) => answer.position === position),
  );
  if (
    !needsManualBlindtestReveal(settings) ||
    (!everyoneAnswered && Date.now() < startedAt.getTime() + settings.listenSeconds * 1000)
  ) {
    return { ok: false as const, error: "Le morceau est encore en cours" };
  }
  await prisma.blindtestRoom.updateMany({
    where: {
      id: roomId,
      status: "playing",
      currentTrack: position,
      trackStartedAt: room.trackStartedAt,
      revealedAt: null,
    },
    data: { revealedAt: new Date() },
  });
  return buildResponse(roomId, { type: "round-revealed" });
}

export async function nextTrack(roomId: string, position: number) {
  if (!hasBlindtestRoomParticipants) {
    return { ok: false as const, error: BLINDTEST_ROOM_PARTICIPANTS_UNAVAILABLE };
  }

  const user = await requirePlayer();
  if (!user) return { ok: false as const, error: "Non authentifié" };

  const room = await prisma.blindtestRoom.findUnique({
    where: { id: roomId },
    include: {
      blindtest: { select: { settings: true, tracks: { select: { position: true } } } },
    },
  });
  if (!room) return { ok: false as const, error: "Room introuvable" };
  if (room.hostId !== user.id) return { ok: false as const, error: "Seul l'hôte peut avancer" };
  if (room.status !== "playing") return { ok: false as const, error: "Partie non en cours" };

  if (room.currentTrack !== position)
    return { ok: false as const, error: "Le morceau a déjà changé" };
  const settings = readBlindtestSettings(room.blindtest.settings);
  if (needsManualBlindtestReveal(settings) && !room.revealedAt) {
    return { ok: false as const, error: "Affiche la réponse avant de passer au titre suivant" };
  }
  const participants = normalizeParticipants(room.participants);
  const everyoneAnswered = participants.every((player) =>
    player.answers.some((answer) => answer.position === position),
  );
  const deadline =
    (room.trackStartedAt?.getTime() ?? room.updatedAt.getTime()) + settings.listenSeconds * 1000;
  if (
    Date.now() < deadline + settings.revealSeconds * 1000 &&
    (!everyoneAnswered || settings.revealSeconds > 0)
  ) {
    return { ok: false as const, error: "Le morceau est encore en cours" };
  }
  const currentRound = { id: roomId, status: "playing", currentTrack: position };
  const trackCount = room.blindtest.tracks.length;
  const isLast = room.currentTrack + 1 >= trackCount;

  if (isLast) {
    const winnerId = computeWinner(participants);

    const finished = await prisma.blindtestRoom.updateMany({
      where: { ...currentRound, participants: { equals: room.participants as Prisma.JsonArray } },
      data: { status: "finished", winnerId, trackStartedAt: null },
    });
    if (!finished.count) return { ok: false as const, error: "La room a changé. Réessaie." };

    // Enregistre les scores au classement mondial (best effort : ne bloque pas
    // la fin de partie si la table n'existe pas encore / erreur transitoire).
    try {
      await recordGameScores(
        participants.map((p) => ({
          playerId: p.playerId,
          username: p.username,
          score: p.score,
        })),
      );
    } catch {
      // ignoré volontairement
    }

    return buildResponse(roomId, { type: "game-end", winnerId });
  }

  const advanced = await prisma.blindtestRoom.updateMany({
    where: currentRound,
    data: {
      currentTrack: { increment: 1 },
      trackStartedAt: new Date(),
      revealedAt: null,
    },
  });

  if (!advanced.count) return { ok: false as const, error: "Le morceau a déjà changé" };
  const snap = await getBlindtestRoomSnapshot(roomId);
  if (!snap) return { ok: false as const, error: "Room introuvable" };
  return {
    ok: true as const,
    room: snap,
    event: { type: "next-track" as const, currentTrack: snap.currentTrack },
  };
}

export async function rematch(roomId: string) {
  if (!hasBlindtestRoomParticipants) {
    return { ok: false as const, error: BLINDTEST_ROOM_PARTICIPANTS_UNAVAILABLE };
  }

  const user = await requirePlayer();
  if (!user) return { ok: false as const, error: "Non authentifié" };

  const room = await prisma.blindtestRoom.findUnique({ where: { id: roomId } });
  if (!room) return { ok: false as const, error: "Room introuvable" };
  const participants = normalizeParticipants(room.participants);
  if (!findParticipant(participants, user.id)) {
    return { ok: false as const, error: "Tu n'es pas dans cette room" };
  }

  const nowIso = new Date().toISOString();
  const reset = participants.map((p) => ({
    ...p,
    score: 0,
    answers: [],
    lastSeenAt: nowIso,
  }));

  await prisma.blindtestRoom.update({
    where: { id: roomId },
    data: {
      status: "waiting",
      currentTrack: 0,
      winnerId: null,
      trackStartedAt: null,
      revealedAt: null,
      participants: reset as unknown as Prisma.JsonArray,
    },
  });

  return buildResponse(roomId, { type: "rematch" });
}
