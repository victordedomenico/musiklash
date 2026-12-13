import ModeHero from "@/components/ui/ModeHero";
import CreateBattleFeatForm from "./CreateBattleFeatForm";

export const metadata = { title: "Créer un BattleFeat solo — MusiKlash" };

export default function CreateBattleFeatPage() {
  return (
    <div className="page-shell py-12">
      <ModeHero
        mode="battlefeat"
        size="lg"
        back={{ href: "/create", label: "Tous les modes" }}
        title="Créer un BattleFeat solo"
        subtitle="Choisis un artiste de départ et une difficulté. D'autres joueurs pourront rejouer ton BattleFeat solo."
        meta={["Solo"]}
      />
      <div className="mt-8 mx-auto max-w-3xl">
        <CreateBattleFeatForm />
      </div>
    </div>
  );
}
