import { MoodtrackGame } from "@/components/CommunityMusicGame";
import { SITUATION_SETS } from "@/lib/community-music";

export const metadata = {
  title: "Moodtrack · La bande-son de chaque situation",
  description:
    "Choisis la bande-son de chaque situation et compare ton choix au top 5 des joueurs.",
};

export default async function MoodtrackPage({
  searchParams,
}: {
  searchParams: Promise<{ situation?: string | string[] }>;
}) {
  const { situation } = await searchParams;
  const setIndex = SITUATION_SETS.findIndex(({ prompts }) =>
    prompts.some(({ id }) => id === situation),
  );
  const promptIndex = SITUATION_SETS[setIndex]?.prompts.findIndex(({ id }) => id === situation);
  return (
    <MoodtrackGame
      key={typeof situation === "string" ? situation : undefined}
      initialSetIndex={Math.max(0, setIndex)}
      initialPromptIndex={promptIndex ?? 0}
    />
  );
}
