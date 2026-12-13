import ModeHero from "@/components/ui/ModeHero";
import CreateBlindtestForm from "@/app/create-blindtest/CreateBlindtestForm";

export default function CreateFlashBlindtestPage() {
  return (
    <div className="page-shell max-w-5xl py-8 md:py-12">
      <ModeHero
        mode="flash"
        size="lg"
        back={{ href: "/create", label: "Tous les modes" }}
        title="Blindtest éclair"
        subtitle="Compose exactement 5 morceaux : un Easy, un Medium, un Hard, un Expert et un Impossible. Plus tu trouves vite, plus tu marques. Le jackpot : les 5 titres en 0,1 s."
        meta={["5 morceaux", "0,1 s → 15 s", "Solo"]}
      />
      <div className="mt-8">
        <CreateBlindtestForm mode="solo" variant="flash" />
      </div>
    </div>
  );
}
