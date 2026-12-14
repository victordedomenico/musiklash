import "server-only";

import prisma from "@/lib/prisma";
import { getTrackInfo, searchTracks } from "@/lib/deezer";
import { sanitizeTrackForClient } from "@/lib/deezer-sanitize";
import { createClient } from "@/lib/supabase/server";
import { getGuestIdentityFromCookies } from "@/lib/guest";
import { getOneHitPanel, parseRewindFilters } from "@/lib/one-hit";
import {
  ONE_HIT_YEARS,
  SITUATION_SETS,
  type CommunityResult,
  type CommunityRound,
  type CommunityTrack,
} from "@/lib/community-music";

export function getCommunityRoundKey(round: CommunityRound) {
  if (
    round?.mode === "situations" &&
    SITUATION_SETS.some((set) => set.prompts.some(({ id }) => id === round.situation))
  ) {
    return `situations:${round.situation}`;
  }
  if (round?.mode === "one-hit" && ONE_HIT_YEARS.includes(round.year)) {
    const filters = parseRewindFilters(round.lang, round.genres);
    if (!filters || getOneHitPanel(round.year, filters).length === 0) return null;
    // Unfiltered English ballots keep their historical key so existing votes still count.
    if (filters.lang === "en" && filters.genres.length === 0) return `one-hit:${round.year}`;
    return `one-hit:${filters.lang}:${filters.genres.join("+") || "all"}:${round.year}`;
  }
  return null;
}

export async function getCommunityPlayer() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? (await getGuestIdentityFromCookies())?.id ?? null;
}

export async function getCommunityResult(
  roundKey: string,
  playerId: string,
): Promise<CommunityResult | null> {
  const own = await prisma.communityMusicVote.findUnique({
    where: { roundKey_playerId: { roundKey, playerId } },
  });
  if (!own) return null;

  const counts = await prisma.$queryRaw<(CommunityTrack & { votes: number })[]>`
    SELECT track_key AS key, max(title) AS title, max(artist) AS artist,
           max(cover_url) AS "coverUrl", count(*)::int AS votes
    FROM public.community_music_votes
    WHERE round_key = ${roundKey}
    GROUP BY track_key
    ORDER BY votes DESC, track_key ASC
  `;
  const ownVotes = counts.find((track) => track.key === own.trackKey)?.votes ?? 0;
  return {
    ownKey: own.trackKey,
    ownTrack: {
      key: own.trackKey,
      title: own.title,
      artist: own.artist,
      coverUrl: own.coverUrl,
      votes: ownVotes,
    },
    ownRank: 1 + counts.filter((track) => track.votes > ownVotes).length,
    total: counts.reduce((total, track) => total + track.votes, 0),
    tracks: roundKey.startsWith("situations:") ? counts.slice(0, 5) : counts,
  };
}

export function getOneHitTrack(round: Extract<CommunityRound, { mode: "one-hit" }>, key: string) {
  const filters = parseRewindFilters(round.lang, round.genres);
  if (!filters) return undefined;
  return getOneHitPanel(round.year, filters).find((track) => track.key === key);
}

export async function getSituationTrack(key: string) {
  if (!/^\d{1,15}$/.test(key) || !Number.isSafeInteger(Number(key)) || Number(key) < 1) {
    return null;
  }
  const track = await getTrackInfo(key);
  if (!track?.title || !track.artist || !track.preview) return null;
  return {
    key: String(Number(key)),
    title: track.title,
    artist: track.artist,
    coverUrl: track.coverUrl,
  };
}

function normalizeCredit(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{Mark}/gu, "")
    .replace(/[^\p{Letter}\p{Number}]/gu, "");
}

const ONE_HIT_DEEZER_TITLES: Record<string, string> = {
  "It Must Have Been Love": 'It Must Have Been Love (From the Film "Pretty Woman")',
  "Independent Women Part I": "Independent Women, Pt. 1",
};

export async function findOneHitAudio(track: CommunityTrack & { deezerId?: number | null }) {
  if (track.deezerId) {
    const info = await getTrackInfo(track.deezerId);
    if (info?.preview) return { id: track.deezerId, preview: info.preview };
  }
  const artistCredit = track.artist.split(/ Featuring /i)[0];
  const leadArtist = artistCredit.split(/ With | & | And | X |, | \+ /i)[0];
  const providerTitle = ONE_HIT_DEEZER_TITLES[track.title] ?? track.title;
  const title = normalizeCredit(providerTitle);
  const allowedArtists = [normalizeCredit(artistCredit), normalizeCredit(leadArtist)];
  const matches = await searchTracks(`${track.title} ${artistCredit}`);
  const result = matches.find((entry) => {
    const cleanTitle = entry.title.replace(
      /\s*\((?:(?:feat\.|featuring) [^)]+|remaster(?:ed)?(?: \d{4})?)\)$/gi,
      "",
    );
    return (
      normalizeCredit(cleanTitle) === title &&
      allowedArtists.includes(normalizeCredit(entry.artist.name))
    );
  });
  return result ? sanitizeTrackForClient(result) : null;
}
