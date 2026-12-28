// Mini-jeu « Tout pour ma pomme » : ce que dit la télé. Une phrase courte et drôle par instant ; au bilan, qui a gagné quoi, sans
// blague. Tout est écrit pour ce jeu. Jamais d’accord avec un pseudo, jamais « de {pseudo} » ni « que {pseudo} » (« d’Inès »).
import type { VerdictPomme } from "@blink/shared";

export const PHRASE_MAX = 60;

const RESERVE = {
  premiere: [
    "Un coffre, une table. Que peut-il arriver\u00a0?",
    "Du chocolat pour tout le monde. En théorie.",
    "Le coffre est plein, les poches sont vides.",
    "Regardez autour de vous. Tout le monde a faim.",
    "Une table, un coffre, et beaucoup trop de mains.",
    "Le potager offre le dessert. Soyez sages.",
    "Tout le monde a l’air honnête. Pour l’instant.",
    "Assez de chocolat pour rester en bons termes.",
  ],
  coffre: [
    "Le coffre passe au milieu. Les mains sur la nappe.",
    "Encore du chocolat. Encore des regards en coin.",
    "Ça sent le cacao et les mauvaises idées.",
    "Un coffre bien rempli, des sourires bizarres.",
    "Qui veut partager\u00a0? Qui veut vraiment\u00a0?",
    "Le coffre est lourd. La tentation aussi.",
    "Les pions n’oublient rien. Regardez les moustaches.",
    "Nouveau coffre. Mêmes amis, pour l’instant.",
  ],
  report: ["Les restes d’avant sont dans ce coffre.", "Rien ne se perd\u00a0: le reste est dans ce coffre.", "On a gratté le fond\u00a0: il y en a un peu plus."],
  derniere: ["Dernier coffre, et il est plus gros. Bonne chance.", "Le plus gros pour la fin. Tout peut changer.", "Dernier coffre\u00a0! Après, on se reparlera."],
  choix: [
    "Cachez votre écran. Même à votre moitié.",
    "On choisit. Et on garde le même visage.",
    "À côté, ça regarde. Et ça fait semblant de rien.",
    "Le doigt sur l’écran, la main sur le cœur.",
    "Plus un regard. Enfin, si, un petit.",
    "Les cloches sont prêtes. Et vous\u00a0?",
    "Personne ne vous juge. Pas encore.",
    "Un seul doigt, et des années d’amitié.",
    "Le chocolat n’attend pas.",
    "Chut, ça réfléchit très fort.",
    "Dernière chance de rester sympathique.",
    "Une seule main, et tout le coffre disparaît.",
  ],
  revelation: [
    "Qui a gardé les mains propres\u00a0?",
    "Les cloches ne mentent jamais.",
    "On respire, et on soulève.",
    "Regardez les visages, pas les cloches.",
    "Attention, une main peut en sortir.",
    "Sous les cloches, la vérité. Un peu collante.",
    "Personne ne quitte la table.",
    "Le suspense est au lait.",
  ],
} as const satisfies Record<string, readonly string[]>;

export type InstantPomme = keyof typeof RESERVE;
export const PHRASES_POMME: Readonly<Record<InstantPomme, readonly string[]>> = RESERVE;

/** Entraînement : la télé dit quoi faire, un geste à la fois. */
export const CONSIGNES_POMME = {
  annonce: "Voici le coffre. On joue une fois pour de faux.",
  choix: "Sur ton téléphone\u00a0: partage, ou rafle. C’est secret.",
  revelation: "On lève les cloches\u00a0: d’abord les partages.",
} as const;

/** Ce que dit la télé d’une partie. `melanger` : le hasard du jeu. Réserve épuisée : une chaîne vide. */
export function creerConteur(melanger: <T>(liste: readonly T[]) => T[]): (instant: InstantPomme) => string {
  // Tout est mélangé d’avance : le hasard du jeu ne dépend jamais de ce qui a été dit, donc de ce qui a été choisi.
  const paquets = new Map((Object.keys(RESERVE) as InstantPomme[]).map((i) => [i, melanger<string>(PHRASES_POMME[i])]));
  return (instant) => paquets.get(instant)?.pop() ?? "";
}

export const pieces = (n: number): string => `${n}\u00a0${n > 1 ? "pièces" : "pièce"}`;

interface Compte {
  issue: VerdictPomme["issue"];
  coffre: number;
  mise: number;
  /** Ce que touche chacun de ceux qui partagent. */
  part: number;
  reste: number;
  /** Pseudo du seul voleur. */
  voleur: string;
  derniere: boolean;
}

/** Le verdict, en très gros. */
export function titreDuVerdict({ issue, voleur, reste }: Compte): string {
  switch (issue) {
    case "partage":
      // Une part reste au fond : quelqu’un n’a pas choisi, « tout le monde » serait faux.
      return reste === 0 ? "Tout le monde partage\u00a0!" : "Personne n’a raflé\u00a0!";
    case "rafle":
      return `${voleur} rafle tout\u00a0!`;
    case "voleurs":
      return "Trop de voleurs\u00a0!";
    case "personne":
      return "Tout le monde a raflé\u00a0!";
  }
}

/** Qui a gagné quoi. Une pièce qui ne va à personne se dit toujours. */
export function detailDuVerdict({ issue, coffre, mise, part, reste, derniere }: Compte): string {
  const suite = reste === 0 ? "" : derniere ? ` ${pieces(reste)} au fond du coffre.` : ` ${pieces(reste)} pour le coffre suivant.`;
  switch (issue) {
    case "partage":
      return `${pieces(part)} chacun.${suite}`;
    case "rafle":
      return `${pieces(coffre)} d’un coup. Rien pour les autres.`;
    case "voleurs":
      // Aucun de ceux qui partagent n’a choisi : le coffre reste plein.
      if (reste === coffre) return `Voleurs\u00a0: −${pieces(mise)}. Personne d’autre n’a choisi.${suite}`;
      return `Voleurs\u00a0: −${pieces(mise)}. Les autres\u00a0: +${part}.${suite}`;
    case "personne":
      return `Chacun perd ${pieces(mise)}, et le coffre se referme.`;
  }
}
