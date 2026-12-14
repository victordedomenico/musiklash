import { FIRST_ONE_HIT_YEAR, LAST_ONE_HIT_YEAR } from "@/lib/community-music";
import { getRewindAvailability } from "@/lib/one-hit";
import { RewindGame } from "@/components/CommunityMusicGame";

export const metadata = {
  title: "Rewind · Un tube par année",
  description: `Dix tubes par année, de ${FIRST_ONE_HIT_YEAR} à ${LAST_ONE_HIT_YEAR}, en anglais, français ou espagnol. Choisis tes styles, garde ton préféré et découvre les votes.`,
};

export default function RewindPage() {
  return <RewindGame availability={getRewindAvailability()} />;
}
