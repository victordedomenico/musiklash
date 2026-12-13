import type { Metadata } from "next";
import CreateBracketForm from "./CreateBracketForm";
import ModeHero from "@/components/ui/ModeHero";
import { getI18n } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "Créer un bracket — MusiKlash",
};

export default async function CreateBracketPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const { mode } = await searchParams;
  const { t } = await getI18n();
  return (
    <div className="page-shell py-12">
      <ModeHero
        mode="bracket"
        size="lg"
        back={{ href: "/create", label: "Tous les modes" }}
        title="Créer un bracket"
        subtitle="Transforme ta sélection musicale en tournoi éliminatoire morceau par morceau."
        meta={[mode === "multi" ? "Multijoueur" : "Solo"]}
      />
      <div className="mt-8">
        <CreateBracketForm
          mode={mode === "multi" ? "multi" : "solo"}
          timerTexts={t.multiplayerRoom}
        />
      </div>
    </div>
  );
}
