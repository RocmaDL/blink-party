// Mini-jeu « La roulette à tartes » : les phrases du Potager, une par instant, dites par la télé.
// {a} : le joueur qui agit. {c} : la cible, la victime ou le revenant. Une phrase ne revient jamais dans une partie : la
// réserve d’un instant épuisée, la télé se tait. On ne connaît ni le genre ni l’initiale d’un pseudo : pas d’accord avec
// lui, pas de « de {a} » ni de « que {c} ». Soixante caractères au plus, pseudos de douze lettres compris.
// `suspense` : le canon tourne encore, la phrase ne nomme donc jamais la cible et ne laisse rien deviner.

export const PHRASE_MAX = 60;

const RESERVE = {
  charge: [
    "La crème est fraîche, les scrupules moins.",
    "On mélange. Personne ne note, hein\u00a0?",
    "Le chef a goûté. Il en a repris trois fois.",
    "Comptez bien, le canon ne fait pas crédit.",
    "Tout est bio, même les ennuis.",
    "C’est chargé. Les serviettes sont au fond à droite.",
    "Mélangé au fouet, servi à toute vitesse.",
    "Ça sent la vanille et la mauvaise foi.",
    "Le canon a eu son goûter.",
    "Aucune tarte n’a été maltraitée. Vous, on verra.",
    "Une recette de grand-mère. Elle visait bien.",
    "Secouer avant de servir. Voilà, c’est fait.",
  ],
  fournee: ["On vide le frigo\u00a0: tout compte double\u00a0!", "Tout le monde à table, tout compte double\u00a0!", "Four à fond, crème partout\u00a0: tout compte double\u00a0!"],
  menace: [
    "{a} tient la manivelle. Courage, les autres.",
    "{a} cherche une tête à tartiner.",
    "{a} sourit. C’est mauvais signe.",
    "{a} compte sur ses doigts. Il en manque.",
    "Regardez {a} dans les yeux. Ou pas.",
    "{a} a faim de vengeance et de chantilly.",
    "Qui a fini la mousse\u00a0? {a} s’en souvient.",
    "Soyez gentils avec {a}. Vite.",
    "{a} hésite. Le canon, lui, est prêt.",
    "Un compliment pour {a}\u00a0? C’est le moment.",
    "{a} réfléchit. On entend la crème tourner.",
    "Personne ne bouge, {a} choisit.",
    "{a} promet que ça n’a rien de personnel.",
    "{a} a toujours dit que ce n’était qu’un jeu.",
    "{a} retrousse ses manches. Reculez.",
    "{a} regarde la table comme une carte des desserts.",
    "{a} a les pleins pouvoirs, et de la crème.",
    "Quelqu’un doit de l’argent à {a}\u00a0?",
    "C’est le moment de regarder ses chaussures.",
    "Les paris sont ouverts, les parapluies aussi.",
    "Souriez. Ou cachez-vous. Les deux se tentent.",
    "Qui servira d’assiette\u00a0? {a} décide.",
    "{a} fait des calculs. La table fait des prières.",
    "Un volontaire\u00a0? Non\u00a0? {a} va en trouver un.",
  ],
  dernier: ["Dernier projectile\u00a0: qui a compté sourit.", "Il n’en reste qu’un. Qui a suivi\u00a0?", "Un seul projectile. Tout le monde a compté, non\u00a0?"],
  suspense: [
    "La table retient son souffle et sa chaise.",
    "Quelqu’un va finir en dessert.",
    "Rentrez le menton, fermez la bouche.",
    "Le canon ronronne. Il a bien mangé.",
    "Statistiquement, ça va mal finir.",
    "Une pensée pour les chemises blanches.",
    "Le canon n’a pas d’amis. C’est pratique.",
    "Rappel\u00a0: la crème se lave à trente degrés.",
    "Ça tourne, ça tourne, et ça va s’arrêter.",
    "Livraison à domicile. Mais chez qui\u00a0?",
    "L’amitié attendra la fin du tour.",
    "Au menu\u00a0: une surprise.",
    "Fermez les yeux. Le canon, lui, regarde.",
    "Trop tard pour négocier.",
    "Les navets regardent entre leurs feuilles.",
    "Quelqu’un cherche déjà une serviette.",
    "{a} lâche la manivelle. C’est parti.",
    "{a} sifflote, l’air de rien.",
    "Tout le monde sourit. Personne n’y croit.",
    "Qui a commandé un dessert\u00a0?",
    "Le canon hésite. Il aime bien tout le monde.",
    "Le potager entier a posé son arrosoir.",
    "Un tour de manège, et quelqu’un descend.",
    "Les nappes ne servent plus à rien.",
  ],
  retard: ["{a} rêvait. Le canon a choisi.", "Temps écoulé\u00a0: {a} se vise, c’est la règle.", "{a} dormait. Le canon a vérifié.", "Pas de réponse\u00a0? Le canon répond pour {a}."],
  tarte: [
    "En plein dans le dessert\u00a0!",
    "{c} a de la crème jusqu’aux souvenirs.",
    "Masque de beauté offert à {c}.",
    "{c} goûte avec le front.",
    "Farine, beurre, œufs, {c}.",
    "{c} en reprendra, sans faire exprès.",
    "{c} voit la vie en crème.",
    "La tarte va bien. {c} moins.",
    "{a} signe un chef-d’œuvre à la chantilly.",
    "{c} connaît enfin la recette.",
    "Joli coup. {c} applaudit avec les cils.",
    "Au potager, même les navets ont ri.",
    "{c} a le nez dans la vanille.",
    "Livrée fraîche, étalée fraîche.",
    "{c} porte la chantilly à merveille.",
    "{a} et {c} étaient en bons termes.",
  ],
  tarteSoi: [
    "{a} se tartine sans aide.",
    "But contre son camp, à la crème.",
    "{a} avait compté. Presque.",
    "C’était courageux. C’est surtout crémeux.",
    "{a} a trouvé la tarte. Avec le nez.",
    "{a} a eu une idée. Elle colle.",
    "Belle audace, triste brushing.",
    "{a} garde la tête haute et le nez plein.",
    "On n’est jamais mieux servi que par soi-même.",
    "{a} l’a vue venir. De très près.",
  ],
  confettis: [
    "Des confettis\u00a0! {c} respire de nouveau.",
    "{c} a droit à une fête surprise.",
    "Bon anniversaire, {c}\u00a0! Ah, pas aujourd’hui\u00a0?",
    "Fausse alerte. {c} dit que c’était prévu.",
    "Pouf. {c} n’a rien, {a} fait la tête.",
    "{c} trouvera des confettis jusqu’en juin.",
    "Tout ce bruit pour du papier.",
    "Carnaval privé pour {c}.",
    "La tarte est restée au chaud.",
    "{a} vise bien. Le canon s’en moque.",
    "C’est la fête, et {c} n’avait rien demandé.",
    "{a} voulait une tarte. Le canon voulait danser.",
  ],
  courage: [
    "Des confettis\u00a0! {a} rejoue, le menton haut.",
    "{a} le savait. Enfin, {a} le dit.",
    "Même pas peur, même pas sale.",
    "{a} rejoue. La table rigole moins.",
    "Le culot, ça paie\u00a0: {a} rejoue\u00a0!",
    "{a} a des nerfs en caramel dur.",
    "Pluie de confettis sur {a}, et ça repart.",
    "Chance ou calcul\u00a0? {a} ne dira rien.",
    "Applaudissez, {a} recommence.",
    "Zéro tarte, un ego tout neuf.",
    "{a} rejoue, et prend tout son temps.",
  ],
  double: [
    "Double crème\u00a0! {c} est quelque part là-dessous.",
    "Supplément chantilly pour {c}.",
    "{c} demande l’addition. Et c’est double.",
    "Il faudra une spatule pour retrouver {c}.",
    "Deux couches de crème. {c} n’aura pas froid.",
  ],
  /** À la première élimination : la télé apprend à la table comment on revient. */
  promesse: ["Trois bons paris de suite, et {c} revient\u00a0!"],
  elimine: [
    "{c} va se rincer. On garde sa chaise.",
    "{c} quitte la table, mais parie encore.",
    "{c} finit en mille-feuille.",
    "{c} passe côté public, avec une paille.",
    "{c} a fini son assiette avec les oreilles.",
    "On salue {c}, quelque part là-dessous.",
    "{c} sort par la porte des desserts.",
    "{c} n’a plus de vie, mais quelle allure.",
    "{c} prend une douche et des notes.",
  ],
  retour: [
    "Trois bons paris\u00a0: {c} revient, serviette au cou\u00a0!",
    "{c} revient. La crème a séché, pas la rancune.",
    "On croyait {c} au lavage. Surprise\u00a0!",
    "Comme une bonne pâte, {c} remonte.",
    "{c} revient, fourchette à la main.",
    "Coup de torchon, et {c} est de retour.",
    "Rendez sa chaise à {c}\u00a0!",
  ],
  loupe: ["{a} regarde dans le canon. C’est permis.", "{a} sait. {a} ne dira rien.", "Observez bien la tête que fait {a}.", "{a} colle son œil au canon. Original."],
  serviette: ["{a} s’essuie et retrouve une vie.", "Un coup de serviette, et {a} repart.", "{a} récupère une vie, et ses sourcils.", "Une vie de plus pour {a}, une nappe de moins."],
  gouteurTarte: ["Le goûteur confirme\u00a0: c’était une tarte.", "Une tarte de moins. Le goûteur en redemande.", "C’était une tarte\u00a0: le goûteur en est couvert.", "Miam. Le canon perd une tarte."],
  gouteurConfettis: ["Le goûteur mâche des confettis. Quel métier.", "Des confettis. Le goûteur va avoir soif.", "C’était des confettis. Le goûteur boude.", "Confettis\u00a0! Le goûteur éternue en couleurs."],
  double_creme: ["{a} ajoute une louche. Puis une autre.", "{a} remet de la crème sur la crème.", "Double crème\u00a0: la prochaine tarte coûte deux vies.", "{a} ne lésine pas sur la garniture."],
  ficelle: ["{a} ficelle {c} comme un rôti.", "Joli nœud. {c} passera son tour.", "{c} a un nœud de plus, et un tour de moins.", "{c} ressemble à un paquet cadeau."],
  passeFicelle: ["{c} tire sur son nœud et passe son tour.", "{c} est en ficelle, son tour saute.", "{c} passe son tour, les mains prises."],
  passeAbsent: ["{c} a filé, son tour passe.", "{c} manque à l’appel, on passe.", "Chaise vide\u00a0: on saute {c}."],
  absentSort: ["{c} n’est plus là\u00a0: on se partage sa part.", "{c} a quitté la cuisine. Ça sent le brûlé.", "{c} a quitté la table avant le dessert."],
} as const satisfies Record<string, readonly string[]>;

export type InstantRoulette = keyof typeof RESERVE;
export const PHRASES_ROULETTE: Readonly<Record<InstantRoulette, readonly string[]>> = RESERVE;

/** L’entraînement : une consigne à la charge, puis une par tir, toujours dans cet ordre. */
export const ETAPES_ESSAI: Readonly<{ charge: string; tirs: readonly string[] }> = {
  charge: "Comptez les tartes\u00a0: ensuite, on ne les voit plus.",
  tirs: [
    "{a} choisit une cible. Les autres parient.",
    "Se viser\u00a0: des confettis, et on rejoue avec des points.",
    "Un gadget en main\u00a0? Il se sort avant de viser.",
    "Sans vie, trois bons paris de suite font revenir.",
  ],
};

/** Le bonimenteur d’une partie. `melanger` : le hasard du jeu. Réserve épuisée : une chaîne vide. */
export function creerBonimenteur(melanger: <T>(liste: readonly T[]) => T[]): (instant: InstantRoulette, a?: string, c?: string) => string {
  const paquets = new Map<InstantRoulette, string[]>();
  return (instant, a = "", c = "") => {
    let paquet = paquets.get(instant);
    if (!paquet) paquets.set(instant, (paquet = melanger(PHRASES_ROULETTE[instant])));
    // Une fonction en remplacement : un pseudo contenant « $& » reste tel quel.
    return (paquet.pop() ?? "").replaceAll("{a}", () => a).replaceAll("{c}", () => c);
  };
}
