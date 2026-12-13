import CreateSmashPassForm from "./CreateSmashPassForm";
import ModeHero from "@/components/ui/ModeHero";

export const metadata = { title: "Créer Smash or Pass — MusiKlash" };

export default async function CreateSmashPassPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const { mode } = await searchParams;
  const resolvedMode: "solo" | "multi" = mode === "multi" ? "multi" : "solo";

  return (
    <div className="page-shell py-12">
      <ModeHero
        mode="smashpass"
        size="lg"
        back={{ href: "/create", label: "Tous les modes" }}
        title="Créer un Smash or Pass"
        subtitle={
          resolvedMode === "multi"
            ? "Construis un deck et invite tes amis à voter Smash ou Pass en temps réel."
            : "Swipe musical : Smash ou Pass sur chaque morceau, album ou artiste."
        }
        meta={[resolvedMode === "multi" ? "Multijoueur" : "Solo"]}
      />
      <div className="mt-8">
        <CreateSmashPassForm mode={resolvedMode} />
      </div>
    </div>
  );
}
