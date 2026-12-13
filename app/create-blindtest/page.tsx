import CreateBlindtestForm from "./CreateBlindtestForm";
import ModeHero from "@/components/ui/ModeHero";

export const metadata = { title: "Créer un blindtest — MusiKlash" };

export default async function CreateBlindtestPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const { mode } = await searchParams;
  const resolvedMode: "solo" | "multi" = mode === "multi" ? "multi" : "solo";

  return (
    <div className="page-shell py-12">
      <ModeHero
        mode="blindtest"
        size="lg"
        back={{ href: "/create", label: "Tous les modes" }}
        title="Créer un blindtest"
        subtitle={
          resolvedMode === "multi"
            ? "Sélectionne les morceaux — les joueurs devront deviner les titres en temps réel."
            : "Sélectionne les morceaux — les titres seront cachés pendant la partie."
        }
        meta={[resolvedMode === "multi" ? "Multijoueur" : "Solo"]}
      />
      <div className="mt-8">
        <CreateBlindtestForm mode={resolvedMode} />
      </div>
    </div>
  );
}
