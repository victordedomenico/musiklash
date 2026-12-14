import Link from "next/link";
import type { Metadata } from "next";
import {
  Music2,
  Play,
  Trophy,
  ChartNoAxesColumn,
  Bot,
  Users,
  User,
  Sparkles,
  Zap,
  Heart,
  Clapperboard,
  Rewind,
} from "lucide-react";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Guide des modes de jeu",
  description:
    "Apprenez à jouer aux brackets, tierlists, blindtests, Moodtrack, Rewind, BattleFeat et Stream Clash sur MusiKlash. Règles et déroulement expliqués.",
  path: "/guide",
});

export default function GuidePage() {
  const blocks = [
    {
      title: "Bracket",
      icon: <Trophy size={26} />,
      tone: "#f5c413",
      steps: [
        "Création: minimum 3 morceaux, puis le bracket est automatiquement ajusté à la plus petite taille valide (4, 8, 16, 32, 64, 128, 256, 512 ou 1024).",
        "Si la taille du bracket est supérieure au nombre de morceaux, les seeds vides donnent des passes automatiques (bye).",
        "Partie en duel 1v1, sans timer: vous votez morceau par morceau jusqu'à la finale.",
        "Objectif: élire un champion unique puis partager le lien du bracket.",
      ],
    },
    {
      title: "Tierlist",
      icon: <ChartNoAxesColumn size={26} />,
      tone: "#3b82f6",
      steps: [
        "Création: minimum 2 morceaux, sans limite de sélection pratique.",
        "Classement par glisser-déposer sur 7 rangs fixes: S+, S, A, B, C, D, F.",
        "Les morceaux non classés restent dans la zone « À placer » tant qu'ils ne sont pas déplacés.",
        "Chaque session peut être sauvegardée puis partagée via un lien de résultat.",
      ],
    },
    {
      title: "Blindtest — Solo",
      icon: <Music2 size={26} />,
      tone: "#ef4444",
      steps: [
        "Création: minimum 3 morceaux, sans limite de sélection pratique.",
        "À la création, choisis la durée d’écoute de 5 à 25 s, le délai de révélation, l’enchaînement automatique et l’indice.",
        "La vitesse de réponse compte. Le titre rapporte jusqu’à 1 000 points et l’artiste jusqu’à 500 points quand il n’est pas donné en indice.",
        "Tu peux valider avant la fin de l’écoute. Le score final peut être sauvegardé et partagé.",
      ],
    },
    {
      title: "Blindtest — Multijoueur",
      icon: <Users size={26} />,
      tone: "#fb7185",
      steps: [
        "Format room multijoueur: un hôte crée la partie, puis plusieurs joueurs peuvent rejoindre (2 à N) via lien ou Explorer selon la visibilité.",
        "Les réglages et le barème sont partagés par toute la room.",
        "Chaque joueur répond sur chaque morceau; le passage au morceau suivant est synchronisé pour toute la room.",
        "À la fin, le classement se fait au score (égalité possible si score identique).",
      ],
    },
    {
      title: "Blindtest éclair — Solo",
      icon: <Sparkles size={26} />,
      tone: "#20df70",
      steps: [
        "Crée un blindtest éclair avec exactement 5 morceaux. Ils correspondent aux niveaux Easy, Medium, Hard, Expert et Impossible.",
        "Chaque morceau commence par un extrait de 0,1 seconde. Si tu ne reconnais pas le titre, tu peux réécouter un extrait plus long, jusqu’à 0,5, 2, 8 puis 15 secondes.",
        "Trouve le titre avant de passer au morceau suivant. La difficulté du morceau et la durée d’écoute choisie déterminent les points. Passer un morceau rapporte zéro point.",
        "Le morceau courant, ta progression et tes réponses sont sauvegardés sur cet appareil. À la fin, consulte ton score et enregistre ton résultat.",
      ],
    },
    {
      title: "Moodtrack",
      icon: <Clapperboard size={26} />,
      tone: "#ff755d",
      steps: [
        "Choisis une scène parmi les situations proposées, regroupées par thèmes, comme les galères du quotidien, les scènes de film ou les soirées.",
        "Cherche un morceau par son titre ou son artiste, écoute les extraits disponibles, puis choisis celui qui serait la bande-son de la scène.",
        "Valide un seul morceau pour la situation. Ton vote est enregistré et tu peux comparer ton choix au top 5 des autres joueurs.",
        "Passe à une autre scène ou à un autre thème pour voter à nouveau. Chaque situation a son propre classement.",
      ],
    },
    {
      title: "Rewind",
      icon: <Rewind size={26} />,
      tone: "#f5c413",
      steps: [
        "Choisis une langue, un ou plusieurs styles musicaux, puis une année parmi celles disponibles. Tu peux aussi naviguer par décennie ou tirer une année au hasard.",
        "Écoute jusqu’à dix tubes de cette année et garde ton préféré. Si les filtres choisis ne proposent pas assez de morceaux, essaie une autre langue ou d’autres styles.",
        "Ton choix est enregistré pour l’année et les filtres sélectionnés. Les votes de l’année permettent de comparer les titres et de voir le classement.",
        "Reviens sur une année pour retrouver ton choix, puis vote pour d’autres années.",
      ],
    },
    {
      title: "BattleFeat — Solo",
      icon: <User size={26} />,
      tone: "#22d3ee",
      steps: [
        "Mode libre en solo: tu enchaînes les artistes ayant un feat valide avec l'artiste courant.",
        "Pas d'adversaire IA: le but est de prolonger la chaîne le plus loin possible.",
        "Un artiste déjà utilisé, un feat invalide ou un abandon met fin à la session.",
        "En fin de partie, tu peux enregistrer le résultat en PNG puis partager ou recommencer.",
      ],
    },
    {
      title: "BattleFeat — Solo vs IA",
      icon: <Bot size={26} />,
      tone: "#f472b6",
      steps: [
        "Objectif: proposer un artiste ayant un featuring valide avec l'artiste courant, sans jamais réutiliser un artiste déjà joué.",
        "Difficultés: Facile (20s/tour + 4 options), Normal (20s/tour), Difficile (10s/tour).",
        "Chaque coup valide donne +1 point au joueur; l'IA répond ensuite, et marque aussi +1 en cas de coup valide.",
        "Vous avez 1 joker au départ (consommable), et vous pouvez regagner 1 joker (max 1) si l'IA est bloquée.",
      ],
    },
    {
      title: "BattleFeat — Multijoueur",
      icon: <Users size={26} />,
      tone: "#60a5fa",
      steps: [
        "Format room multijoueur: l'hôte crée la room, puis plusieurs joueurs rejoignent (2 à N) via lien ou Explorer si room publique.",
        "Tour par tour en temps réel: 20 secondes pour jouer un artiste valide, sans réutiliser un artiste déjà passé.",
        "Chaque coup valide rapporte des points; un timeout, un feat invalide ou un artiste déjà utilisé pénalise le joueur actif.",
        "À la fin, la room affiche le résultat final avec classement, partage, rejouer et export PNG.",
      ],
    },
    {
      title: "Stream Clash — Solo",
      icon: <Zap size={26} />,
      tone: "#a855f7",
      steps: [
        "Création: minimum 4 morceaux avec extrait audio.",
        "Chaque manche oppose deux morceaux: devine lequel a le meilleur score de popularité Deezer (indice rank).",
        "Tu peux écouter les extraits avant de choisir. Difficultés: Facile (tout écart), Normal (≤ 500K), Difficile (≤ 100K).",
        "10 secondes par manche, +100 pts par bonne réponse. De 5 à 20 manches selon ta configuration.",
      ],
    },
    {
      title: "Smash or Pass — Solo",
      icon: <Heart size={26} />,
      tone: "#ec4899",
      steps: [
        "Création: choisis au moins 5 morceaux, albums ou artistes par deck.",
        "Pour chaque élément: vote Smash ou Pass — les stats communautaires globales s'affichent sur l'élément précédent.",
        "Compteurs de session en direct sur les boutons PASS et SMASH.",
        "Partage ton deck en public ou joue en mode éphémère (non publié).",
      ],
    },
    {
      title: "Smash or Pass — Multijoueur",
      icon: <Users size={26} />,
      tone: "#f472b6",
      steps: [
        "L'hôte crée une room à partir d'un deck; les joueurs rejoignent via lien ou Explorer.",
        "Tout le monde vote Smash ou Pass sur le même élément; l'hôte avance quand tous ont voté.",
        "Barres room + stats communautaires MusiKlash à chaque révélation.",
        "Classement final par nombre de Smash et Pass en fin de partie.",
      ],
    },
    {
      title: "Stream Clash — Multijoueur",
      icon: <Users size={26} />,
      tone: "#c084fc",
      steps: [
        "Format room multijoueur: l'hôte crée la room à partir d'un Stream Clash, puis les joueurs rejoignent (2 à N) via lien ou Explorer.",
        "Même principe que le solo: deux morceaux s'affrontent, chacun choisit le plus populaire en 15 secondes.",
        "Chaque bonne réponse rapporte +100 pts. L'hôte fait avancer les manches une fois que tout le monde a répondu (ou le timer est écoulé).",
        "À la fin, classement par score (égalité possible). Revanche et mode spectateur disponibles.",
      ],
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1120px] py-8 lg:py-10">
      <div
        className="rounded-3xl border px-6 py-6 md:px-8 md:py-7"
        style={{
          borderColor: "#222a38",
          background: "linear-gradient(180deg, rgba(13,16,24,0.9) 0%, rgba(13,16,24,0.72) 100%)",
        }}
      >
        <p
          className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]"
          style={{ borderColor: "#2a3242", color: "#aab1c3" }}
        >
          <Sparkles size={13} />
          Guide rapide
        </p>
        <h1 className="mt-3 text-3xl font-black tracking-[-0.02em] sm:text-4xl lg:text-5xl">
          Règles des modes MusiKlash
        </h1>
        <p
          className="mt-2 max-w-3xl text-sm leading-relaxed sm:text-base"
          style={{ color: "#9aa1b4" }}
        >
          Version lisible et concise des règles: création, déroulé de partie, scoring et fin de
          session.
        </p>
      </div>

      <div className="mt-8 space-y-4 sm:space-y-5">
        {blocks.map((block) => (
          <section
            key={block.title}
            className="rounded-2xl border px-5 py-5 md:px-6 md:py-6"
            style={{ borderColor: "#222a38", background: "rgba(13,16,24,0.72)" }}
          >
            <div className="mb-4 flex items-center gap-3">
              <span
                className="flex h-11 w-11 items-center justify-center rounded-xl border"
                style={{
                  borderColor: "#2a3242",
                  color: block.tone,
                  background: "rgba(255,255,255,0.01)",
                }}
              >
                {block.icon}
              </span>
              <h2 className="text-xl font-black tracking-[-0.01em] sm:text-2xl">{block.title}</h2>
            </div>

            <ol className="space-y-2.5">
              {block.steps.map((step, index) => (
                <li
                  key={step}
                  className="flex items-start gap-3 rounded-xl border px-3 py-2.5"
                  style={{ borderColor: "#2a3242", background: "#121723" }}
                >
                  <span
                    className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold"
                    style={{ borderColor: "#353c48", color: "#9ca3af", background: "#1a1f2a" }}
                  >
                    {index + 1}
                  </span>
                  <span
                    className="text-sm leading-relaxed sm:text-[15px]"
                    style={{ color: "#b2b6c3" }}
                  >
                    {step}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        ))}

        <div className="pt-2">
          <Link
            href="/create"
            className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold sm:text-base"
            style={{ background: "#ff2f6d", color: "#fff" }}
          >
            <Play size={18} />
            Choisir un mode
          </Link>
        </div>
      </div>
    </div>
  );
}
