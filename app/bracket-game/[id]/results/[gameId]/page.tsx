import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import BracketGame from "@/components/BracketGame";
import { isValidSize, type Vote } from "@/lib/bracket";
import ModeHero from "@/components/ui/ModeHero";

export const metadata = {
  title: "Résultats du bracket — MusiKlash",
};

export default async function BracketGameResultsPage({
  params,
}: {
  params: Promise<{ id: string; gameId: string }>;
}) {
  const { id, gameId } = await params;

  const game = await prisma.bracketGame.findUnique({
    where: { id: gameId },
    select: {
      id: true,
      bracketId: true,
      winnerSeed: true,
      createdAt: true,
      votes: {
        select: { round: true, matchIndex: true, winnerSeed: true },
        orderBy: [{ round: "asc" }, { matchIndex: "asc" }],
      },
    },
  });
  if (!game || game.bracketId !== id) notFound();

  const bracket = await prisma.bracket.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      theme: true,
      size: true,
      drawVersion: true,
      tracks: {
        select: {
          seed: true,
          deezerTrackId: true,
          title: true,
          artist: true,
          coverUrl: true,
        },
        orderBy: { seed: "asc" },
      },
    },
  });
  if (!bracket) notFound();
  if (!isValidSize(bracket.size)) notFound();

  const tracks = bracket.tracks.map((t) => ({
    ...t,
    deezerTrackId: Number(t.deezerTrackId),
    cover_url: t.coverUrl,
  }));

  const initialVotes: Vote[] = game.votes.map((v) => ({
    round: v.round,
    matchIndex: v.matchIndex,
    winnerSeed: v.winnerSeed,
  }));

  return (
    <div className="page-shell max-w-3xl py-10">
      <ModeHero
        mode="bracket"
        kicker="Bracket · Résultats"
        title={bracket.title}
        subtitle={bracket.theme ?? undefined}
        meta={[`Partie du ${game.createdAt.toLocaleDateString("fr-FR")}`]}
      />

      <BracketGame
        bracketId={bracket.id}
        size={bracket.size}
        drawVersion={bracket.drawVersion}
        tracks={tracks}
        initialVotes={initialVotes}
        initialSessionId={game.id}
        readOnly
      />
    </div>
  );
}
