"use server";

import prisma from "@/lib/prisma";
import { resolvePlayerIdentity } from "@/lib/guest";
import {
  findOneHitAudio,
  getCommunityPlayer,
  getCommunityResult,
  getCommunityRoundKey,
  getOneHitTrack,
  getSituationTrack,
} from "@/lib/community-music-server";
import { getOneHitPanel } from "@/lib/one-hit";
import { ONE_HIT_YEARS, type CommunityRound } from "@/lib/community-music";

export async function loadCommunityRound(round: CommunityRound) {
  const roundKey = getCommunityRoundKey(round);
  if (!roundKey) return { error: "Cette manche n’existe pas." };
  const tracks = round.mode === "one-hit" ? getOneHitPanel(round.year) : [];
  try {
    const playerId = await getCommunityPlayer();
    const result = playerId ? await getCommunityResult(roundKey, playerId) : null;
    return { tracks, result };
  } catch (error) {
    console.error("Chargement de la manche communautaire", error);
    return {
      tracks,
      result: null,
      error: "Impossible de charger tes votes. Réessaie dans un instant.",
    };
  }
}

export async function voteCommunityRound(round: CommunityRound, trackKey: string) {
  const roundKey = getCommunityRoundKey(round);
  if (!roundKey || typeof trackKey !== "string" || trackKey.length > 64) {
    return { error: "Ce vote est invalide." };
  }
  try {
    const { playerId } = await resolvePlayerIdentity();
    const existing = await getCommunityResult(roundKey, playerId);
    if (existing) return { result: existing };

    const track =
      round.mode === "one-hit"
        ? getOneHitTrack(round.year, trackKey)
        : await getSituationTrack(trackKey);
    if (!track) return { error: "Ce titre est indisponible pour cette manche." };

    await prisma.communityMusicVote.createMany({
      data: [
        {
          roundKey,
          playerId,
          trackKey: track.key,
          title: track.title,
          artist: track.artist,
          coverUrl:
            "coverUrl" in track && typeof track.coverUrl === "string" ? track.coverUrl : null,
        },
      ],
      skipDuplicates: true,
    });
    const result = await getCommunityResult(roundKey, playerId);
    return result ? { result } : { error: "Impossible de retrouver ton vote. Réessaie." };
  } catch (error) {
    console.error("Vote communautaire", error);
    return { error: "Le vote n’a pas pu être confirmé. Réessaie dans un instant." };
  }
}

export async function loadOneHitAudio(year: number, key: string) {
  if (!ONE_HIT_YEARS.includes(year) || typeof key !== "string" || key.length !== 64) return null;
  const track = getOneHitTrack(year, key);
  if (!track) return null;
  try {
    return await findOneHitAudio(track);
  } catch {
    return null;
  }
}
