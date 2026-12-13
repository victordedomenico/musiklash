import { MoodtrackGame } from "@/components/CommunityMusicGame";

export const metadata = {
  title: "Moodtrack · La bande-son de chaque situation",
  description:
    "Choisis la bande-son de chaque situation et compare ton choix au top 5 des joueurs.",
};

export default function MoodtrackPage() {
  return <MoodtrackGame />;
}
