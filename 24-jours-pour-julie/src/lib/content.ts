/** Contenus éditoriaux initiaux et constantes partagées (client + serveur). */

export const SURPRISE_TYPES = [
  { value: "message", label: "Message", icon: "✉️" },
  { value: "photo", label: "Photo", icon: "📷" },
  { value: "video", label: "Vidéo", icon: "🎬" },
  { value: "cadeau", label: "Cadeau physique", icon: "🎁" },
  { value: "bon_cadeau", label: "Bon cadeau", icon: "🎟️" },
  { value: "experience", label: "Expérience", icon: "✨" },
  { value: "souvenir", label: "Souvenir", icon: "🕰️" },
  { value: "enigme", label: "Énigme", icon: "🔎" },
  { value: "lien", label: "Lien externe", icon: "🔗" },
] as const;

export type SurpriseType = (typeof SURPRISE_TYPES)[number]["value"];

export const VOUCHER_TYPES: SurpriseType[] = ["bon_cadeau", "experience"];

export function surpriseTypeLabel(t: string): string {
  return SURPRISE_TYPES.find((s) => s.value === t)?.label ?? "Surprise";
}
export function surpriseTypeIcon(t: string): string {
  return SURPRISE_TYPES.find((s) => s.value === t)?.icon ?? "🎁";
}

export const DEFAULT_CHAPTERS = [
  { title: "Notre histoire", subtitle: "Ce que nous avons vécu" },
  { title: "La femme que tu es", subtitle: "Ce que j'aime chez toi" },
  { title: "La maman que tu es", subtitle: "Notre plus belle réussite" },
  { title: "Notre avenir", subtitle: "Tout ce qu'il nous reste à vivre" },
];

export const DEFAULT_LETTER = `Mon amour,

Cette année, j'avais envie de t'offrir autre chose qu'un simple calendrier de l'Avent.

Pendant 24 jours, j'aimerais te rappeler ce que nous avons vécu, ce que j'aime chez toi, la merveilleuse maman que tu es et tout ce qu'il nous reste à vivre ensemble.

Entre le travail, les filles, la maison et nos nombreux projets, on oublie parfois de prendre du temps pour nous.

Alors, pendant ces 24 jours, chaque jour sera une petite occasion de penser à toi.

Certaines enveloppes contiendront des cadeaux, d'autres des souvenirs, des surprises ou simplement quelques mots.

Mais toutes auront une chose en commun : elles auront été préparées pour toi.

Je t'aime.`;

export const DEFAULT_SETTINGS = {
  applicationTitle: "24 jours pour Julie",
  recipientName: "Julie",
  subtitle: "De toi, de nous et de demain",
  loginTitle: "Un Noël rien que pour toi",
  welcomeMessage: "24 jours de toi, de nous et de demain.",
  pinErrorMessage: "Ce n'est pas tout à fait ça… Essaie encore, mon amour ❤",
  introductionLetter: DEFAULT_LETTER,
  startDate: "2026-12-01",
  timezone: "Europe/Paris",
  snowEnabled: true,
  animationsEnabled: true,
  musicEnabled: false,
  finalMessage: "Tout ce dont je rêvais, je le construis avec toi.",
  chapters: DEFAULT_CHAPTERS,
};

export type DaySeed = {
  day: number;
  chapter: number;
  message: string;
  title: string;
  type: SurpriseType;
  description: string;
};

export const DEFAULT_DAYS: DaySeed[] = [
  // Chapitre 1 — Notre histoire
  { day: 1, chapter: 1, message: "Si c'était à refaire, je te choisirais encore.", title: "Lettre d'amour", type: "message", description: "Une lettre écrite rien que pour toi. Prends le temps de la lire au calme." },
  { day: 2, chapter: 1, message: "Avant d'être quatre, nous étions deux.", title: "Ancienne photo de couple", type: "photo", description: "Te souviens-tu de ce jour-là ?" },
  { day: 3, chapter: 1, message: "Certains moments mériteraient d'être vécus deux fois.", title: "Souvenir raconté", type: "souvenir", description: "Un souvenir que je garde précieusement, raconté avec mes mots." },
  { day: 4, chapter: 1, message: "J'aime encore te séduire.", title: "Rendez-vous surprise", type: "experience", description: "Libère ta soirée : je m'occupe de tout. Tenue élégante conseillée." },
  { day: 5, chapter: 1, message: "Les petites choses font les grandes histoires.", title: "Chocolats préférés", type: "cadeau", description: "Une petite douceur t'attend. Cherche bien…" },
  { day: 6, chapter: 1, message: "Ce soir, oublions le quotidien.", title: "Dîner en amoureux", type: "experience", description: "Ce soir, rien que toi et moi autour d'un bon dîner." },
  // Chapitre 2 — La femme que tu es
  { day: 7, chapter: 2, message: "Tu as aussi le droit de ne penser qu'à toi.", title: "Demi-journée de liberté", type: "bon_cadeau", description: "Bon pour une demi-journée rien qu'à toi, à utiliser quand tu le souhaites." },
  { day: 8, chapter: 2, message: "Tu es belle, même quand tu ne t'en rends pas compte.", title: "Produit de beauté", type: "cadeau", description: "Un petit cadeau pour prendre soin de toi." },
  { day: 9, chapter: 2, message: "Aujourd'hui, c'est moi qui prends soin de toi.", title: "Massage", type: "bon_cadeau", description: "Bon pour un massage. Il suffit de me montrer ce bon." },
  { day: 10, chapter: 2, message: "Tu mérites d'être gâtée sans occasion particulière.", title: "Bijou", type: "cadeau", description: "Parce que tu mérites de briller." },
  { day: 11, chapter: 2, message: "Le temps est parfois le plus beau des cadeaux.", title: "Grasse matinée", type: "bon_cadeau", description: "Bon pour une grasse matinée : je m'occupe des filles et du petit-déjeuner." },
  { day: 12, chapter: 2, message: "Ce soir, laisse-moi tout organiser.", title: "Restaurant surprise", type: "experience", description: "Une table nous attend. Je ne t'en dis pas plus…" },
  // Chapitre 3 — La maman que tu es
  { day: 13, chapter: 3, message: "Notre plus belle réussite nous appelle papa et maman.", title: "Photo de famille", type: "photo", description: "Nous quatre." },
  { day: 14, chapter: 3, message: "À travers leurs yeux, tu es extraordinaire.", title: "Vidéo de Livia et Cara", type: "video", description: "Deux petites voix ont quelque chose à te dire." },
  { day: 15, chapter: 3, message: "Deux petites artistes ont pensé à toi.", title: "Dessins des filles", type: "cadeau", description: "Des œuvres uniques, réalisées avec beaucoup d'amour." },
  { day: 16, chapter: 3, message: "Aujourd'hui, maman est en vacances.", title: "Journée sans tâches ménagères", type: "bon_cadeau", description: "Bon pour une journée sans aucune tâche ménagère." },
  { day: 17, chapter: 3, message: "Ces petites mains grandissent trop vite.", title: "Empreintes des filles", type: "cadeau", description: "Pour garder une trace de ces petites mains." },
  { day: 18, chapter: 3, message: "Merci pour tout ce que tu fais, même lorsque personne ne le remarque.", title: "Bouquet de fleurs", type: "cadeau", description: "Quelques fleurs pour te dire merci." },
  // Chapitre 4 — Notre avenir
  { day: 19, chapter: 4, message: "Notre prochain chapitre est déjà en construction.", title: "Photo du chantier de Chessy", type: "photo", description: "Notre future maison prend forme." },
  { day: 20, chapter: 4, message: "J'imagine déjà nos soirées d'été ensemble.", title: "Illustration de la future terrasse", type: "photo", description: "Imagine-nous ici, un soir d'été." },
  { day: 21, chapter: 4, message: "Il nous reste tellement d'endroits à découvrir.", title: "Week-end en amoureux", type: "experience", description: "Prépare une petite valise : un week-end rien qu'à nous deux." },
  { day: 22, chapter: 4, message: "Faisons une promesse à notre futur nous.", title: "Cinq rêves à réaliser ensemble", type: "message", description: "Cinq rêves que j'aimerais réaliser avec toi." },
  { day: 23, chapter: 4, message: "Dans dix ans, j'espère que tu liras encore ces mots.", title: "Lettre à ouvrir en 2036", type: "cadeau", description: "Une lettre scellée, à n'ouvrir qu'en 2036." },
  { day: 24, chapter: 4, message: "Le plus beau reste à vivre.", title: "Grand cadeau de Noël", type: "cadeau", description: "Joyeux Noël, mon amour." },
];

/**
 * Association initiale jour → position de la pièce dans la grille 4 × 6 (0 à 23).
 * Les pièces apparaissent ainsi un peu partout plutôt que ligne par ligne.
 */
export const DEFAULT_PIECE_POSITIONS = [9, 2, 20, 14, 5, 17, 0, 11, 22, 7, 15, 3, 18, 12, 1, 21, 8, 23, 4, 16, 10, 19, 6, 13];

export const PUZZLE_COLS = 4;
export const PUZZLE_ROWS = 6;
