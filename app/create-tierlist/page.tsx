import CreateTierlistForm from "./CreateTierlistForm";
import ModeHero from "@/components/ui/ModeHero";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Créer une tierlist — MusiKlash" };

export default async function CreateTierlistPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const { mode } = await searchParams;
  const { t } = await getI18n();
  return (
    <div className="page-shell py-12">
      <ModeHero
        mode="tierlist"
        size="lg"
        back={{ href: "/create", label: "Tous les modes" }}
        title="Créer une tierlist"
        subtitle="Sélectionne les morceaux à classer, de S+ à F."
        meta={[mode === "multi" ? "Multijoueur" : "Solo"]}
      />
      <div className="mt-8">
        <CreateTierlistForm
          mode={mode === "multi" ? "multi" : "solo"}
          timerTexts={t.multiplayerRoom}
        />
      </div>
    </div>
  );
}
