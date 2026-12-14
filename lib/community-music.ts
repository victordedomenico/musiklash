import type { MusicGenre } from "@/lib/genres";

export const SITUATION_SETS = [
  {
    id: "quotidien",
    name: "Les galères du quotidien",
    prompts: [
      { id: "bus", text: "Tu rates ton bus de cinq secondes." },
      { id: "interro", text: "Le prof annonce une interro surprise." },
      { id: "batterie", text: "Ton téléphone s’éteint au moment de montrer ton billet." },
      { id: "message", text: "Tu envoies un message sur la mauvaise conversation." },
      {
        id: "chaussette",
        text: "Tu marches en chaussettes dans une flaque au milieu de la cuisine.",
      },
      {
        id: "montage",
        text: "Tu finis de monter ton meuble et tu trouves trois vis sur le tapis.",
      },
      { id: "micro", text: "Tu réalises que ton micro était ouvert pendant toute la visio." },
    ],
  },
  {
    id: "bonnes-nouvelles",
    name: "Les bonnes nouvelles",
    prompts: [
      { id: "crush", text: "Ton crush te répond enfin." },
      { id: "permis", text: "Tu décroches ton permis du premier coup." },
      { id: "concert", text: "Ton artiste préféré annonce un concert dans ta ville." },
      { id: "dernier-jour", text: "Tu sors de ton dernier examen et les vacances commencent." },
      { id: "cles", text: "On te remet les clés de ton premier appart." },
      {
        id: "chien-retrouve",
        text: "On t’appelle pour te dire qu’on a retrouvé ton chien, disparu depuis trois jours.",
      },
      { id: "victoire", text: "Ton équipe marque le but de la victoire à la dernière seconde." },
    ],
  },
  {
    id: "cinema",
    name: "Les scènes de film",
    prompts: [
      { id: "zombies", text: "L’apocalypse zombie vient de commencer." },
      { id: "boss", text: "Tu passes la porte du dernier boss avec un seul point de vie." },
      { id: "casse", text: "Ton équipe vient de réussir le casse du siècle." },
      { id: "generique", text: "Tu t’éloignes au ralenti juste avant le générique de fin." },
      {
        id: "revelation",
        text: "Le détective comprend enfin que le coupable était dans la pièce depuis le début.",
      },
      {
        id: "depart-train",
        text: "Les portes du train se ferment pendant que vous vous dites adieu.",
      },
    ],
  },
  {
    id: "amitie-amour",
    name: "Les amis et les amours",
    prompts: [
      { id: "aveu", text: "Ton meilleur ami t’avoue qu’il est amoureux de toi depuis des années." },
      { id: "distance", text: "Ton pote de l’autre bout du monde sonne chez toi sans prévenir." },
      { id: "ex", text: "Tu croises ton ex au supermarché, panier à la main et en pyjama." },
      {
        id: "reconciliation",
        text: "Deux amis se parlent à nouveau après une dispute qui a duré des mois.",
      },
      {
        id: "dernier-appel",
        text: "Vous vous dites bonne nuit pour la quatrième fois et personne ne raccroche.",
      },
      {
        id: "discours",
        text: "C’est à ton tour de prendre le micro au mariage de ta meilleure amie.",
      },
    ],
  },
  {
    id: "soiree",
    name: "Les nuits qui dérapent",
    prompts: [
      { id: "piste-vide", text: "La piste est vide et tu décides d’aller danser quand même." },
      {
        id: "coupure",
        text: "Le courant saute en plein refrain et tout le monde continue de chanter.",
      },
      {
        id: "club-fin",
        text: "Les lumières du club se rallument et tu découvres qu’il fait déjà jour.",
      },
      {
        id: "karaoke",
        text: "Au karaoké, ton ami te tend le deuxième micro sans t’avoir prévenu.",
      },
      {
        id: "sortie-calme",
        text: "Tu quittes une soirée trop bruyante et tu rentres à pied dans une ville silencieuse.",
      },
      {
        id: "taxi",
        text: "À quatre heures du matin, vous suppliez le chauffeur de passer un dernier morceau.",
      },
    ],
  },
  {
    id: "nostalgie",
    name: "Les souvenirs qui reviennent",
    prompts: [
      { id: "photo-classe", text: "Tu retrouves ta photo de classe en rangeant un carton." },
      { id: "console", text: "Tu rallumes ta vieille console et ta sauvegarde est toujours là." },
      {
        id: "rue-enfance",
        text: "Tu repasses dans la rue où tu as grandi et tout paraît plus petit.",
      },
      {
        id: "repondeur",
        text: "Tu retombes sur le vieux message vocal de quelqu’un qui te manque.",
      },
      {
        id: "vacances-fin",
        text: "La fenêtre est ouverte, la voiture est chargée et c’est le dernier matin des vacances.",
      },
      {
        id: "ecouteurs",
        text: "Tu retrouves le morceau que tu écoutais en boucle avant ton premier jour de lycée.",
      },
    ],
  },
  {
    id: "ailleurs",
    name: "Les envies d’ailleurs",
    prompts: [
      { id: "sans-itineraire", text: "Vous prenez la route sans avoir décidé où dormir ce soir." },
      { id: "sommet", text: "Tu arrives au sommet juste à temps pour voir le soleil se lever." },
      {
        id: "ville-inconnue",
        text: "Tu sors du métro dans une ville où tu n’as jamais mis les pieds, au milieu de la foule.",
      },
      { id: "orage-camping", text: "L’orage éclate pendant que vous essayez de monter la tente." },
      {
        id: "mer-hiver",
        text: "Tu te retrouves seul sur une plage un jour de grand vent, en plein hiver.",
      },
      {
        id: "dernier-ferry",
        text: "Le dernier ferry s’éloigne et vous allez devoir passer la nuit sur l’île.",
      },
    ],
  },
  {
    id: "absurde",
    name: "Les situations absurdes",
    prompts: [
      {
        id: "chat-maire",
        text: "Ton chat est élu maire et tu dois lui préparer son entrée sur scène.",
      },
      { id: "clone", text: "Ton double apparaît et propose de prendre ton service à ta place." },
      {
        id: "ascenseur-espace",
        text: "L’ascenseur dépasse le dernier étage et s’ouvre sur la Lune.",
      },
      {
        id: "fantome-loyer",
        text: "Le fantôme de ton appart a encore oublié de payer sa part du loyer.",
      },
      {
        id: "alien-cuisine",
        text: "Les extraterrestres débarquent et te demandent de leur faire goûter ton plat préféré.",
      },
      {
        id: "voix-off",
        text: "Une voix off raconte tes moindres gestes pendant que tu fais tes courses.",
      },
    ],
  },
] as const;

export const FIRST_ONE_HIT_YEAR = 1970;
export const LAST_ONE_HIT_YEAR = 2026;
export const ONE_HIT_YEARS = Array.from(
  { length: LAST_ONE_HIT_YEAR - FIRST_ONE_HIT_YEAR + 1 },
  (_, index) => LAST_ONE_HIT_YEAR - index,
);

export const REWIND_LANGUAGES = [
  { value: "en", label: "Anglais", source: "Billboard Hot 100" },
  { value: "fr", label: "Français", source: "Top 50 France, titres francophones" },
  { value: "es", label: "Espagnol", source: "Numéros 1 Espagne et Hot Latin Songs" },
] as const;

export type RewindLanguage = (typeof REWIND_LANGUAGES)[number]["value"];

/** Smallest ballot worth playing: years with fewer matching hits are skipped. */
export const REWIND_MIN_PANEL = 4;
export const REWIND_PANEL_SIZE = 10;

/** Hits per year and genre for one language ("_" counts every hit of the year). */
export type RewindAvailability = Record<
  RewindLanguage,
  Record<number, Partial<Record<MusicGenre | "_", number>>>
>;

export function isRewindLanguage(value: unknown): value is RewindLanguage {
  return REWIND_LANGUAGES.some((language) => language.value === value);
}

export function countRewindHits(
  availability: RewindAvailability,
  lang: RewindLanguage,
  year: number,
  genres: readonly MusicGenre[],
) {
  const counts = availability[lang]?.[year];
  if (!counts) return 0;
  if (genres.length === 0) return counts._ ?? 0;
  return genres.reduce((total, genre) => total + (counts[genre] ?? 0), 0);
}

export function getRewindYears(
  availability: RewindAvailability,
  lang: RewindLanguage,
  genres: readonly MusicGenre[],
) {
  return ONE_HIT_YEARS.filter(
    (year) => countRewindHits(availability, lang, year, genres) >= REWIND_MIN_PANEL,
  );
}

export type CommunityTrack = {
  key: string;
  title: string;
  artist: string;
  coverUrl?: string | null;
  album?: string | null;
};

export type CommunityResult = {
  ownKey: string;
  total: number;
  ownRank: number;
  ownTrack: CommunityTrack & { votes: number };
  tracks: (CommunityTrack & { votes: number })[];
};

export type CommunityRound =
  | { mode: "situations"; situation: string }
  | { mode: "one-hit"; year: number; lang?: RewindLanguage; genres?: MusicGenre[] };
