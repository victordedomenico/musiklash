import CreateStreamClashForm from "./CreateStreamClashForm";
import ModeHero from "@/components/ui/ModeHero";

export const metadata = { title: "Créer un Stream Clash — MusiKlash" };

export default async function CreateStreamClashPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const { mode } = await searchParams;
  const resolvedMode: "solo" | "multi" = mode === "multi" ? "multi" : "solo";

  return (
    <div className="page-shell py-12">
      <ModeHero
        mode="streamclash"
        size="lg"
        back={{ href: "/create", label: "Tous les modes" }}
        title="Créer un Stream Clash"
        subtitle={
          resolvedMode === "multi"
            ? "Sélectionne les morceaux — les joueurs devront deviner lequel est le plus populaire en temps réel."
            : "Sélectionne les morceaux — devine lequel est le plus populaire sur Deezer."
        }
        meta={[resolvedMode === "multi" ? "Multijoueur" : "Solo"]}
      />
      <div className="mt-8">
        <CreateStreamClashForm mode={resolvedMode} />
      </div>
    </div>
  );
}
