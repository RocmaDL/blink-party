// Mini-jeu « Tout pour ma pomme » : ce que dit la télé, une phrase courte par instant. Tout est écrit pour ce jeu.
// `{a}` : la personne dont on parle. Jamais d’accord avec un pseudo, jamais « de {a} » ni « que {a} » (« d’Inès »), et une
// phrase qu’on comprend en l’entendant une seule fois. 60 caractères au plus, pseudos de 12 lettres compris.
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
  table: [
    "Un seul coffre pour toute la table.",
    "Le coffre passe au milieu. Les mains sur la nappe.",
    "Encore du chocolat. Encore des promesses.",
    "Ça sent le cacao et les mauvaises idées.",
    "Le coffre grossit à chaque manche. L’appétit aussi.",
    "Un coffre bien rempli, des sourires bizarres.",
    "Qui veut partager\u00a0? Qui veut vraiment\u00a0?",
    "Le coffre est lourd. La tentation aussi.",
  ],
  duo: [
    "Un coffre pour deux. Regardez-vous bien.",
    "Petites tables, grandes trahisons.",
    "À deux, on sait tout de suite qui accuser.",
    "Cherchez votre duo du regard. Grand sourire.",
    "Tête-à-tête au chocolat.",
    "Un coffre à deux\u00a0: pas de témoin, ou presque.",
    "Choisissez bien vos mots, on vous répond en face.",
    "Deux chaises, un coffre, zéro excuse.",
  ],
  confiance: ["La confiance, ça rapporte\u00a0: coffre plus gros\u00a0!", "Personne n’a raflé\u00a0: le coffre a grossi\u00a0!", "Bravo la table\u00a0! Le coffre a grossi de moitié."],
  cagnotte: ["Les miettes de la bagarre sont dans le coffre\u00a0!", "On a tout ramassé\u00a0: le coffre déborde\u00a0!", "Rien ne se perd\u00a0: le reste est dans ce coffre."],
  double: ["Deux fois plus de chocolat, deux fois plus d’ennuis.", "Coffre double\u00a0! Ne bavez pas sur la nappe.", "Double ration. Et doubles soupçons."],
  fuite: ["La télé va compter les mains. Pas les noms.", "Une petite fuite\u00a0: on verra combien de mains\u2026", "Le coffre parle\u00a0: il dira combien, pas qui."],
  silence: ["Plus un mot\u00a0! On choisit en silence.", "Chut. Même les navets se taisent.", "Bouches fermées. Les yeux ont le droit."],
  derniere: ["Dernier coffre, et il est double. Bonne chance.", "Coffre final\u00a0: tout peut encore changer.", "Dernier coffre\u00a0! Après, on se reparlera."],
  parole: [
    "Parlez-vous\u00a0! Promettre ne coûte rien.",
    "Promettez. Tenir, c’est une autre histoire.",
    "Regardez-vous dans les yeux. Longtemps.",
    "Qui a déjà menti\u00a0? Les pions s’en souviennent.",
    "Les plus beaux sourires cachent des mains.",
    "Demandez-lui de jurer. Écoutez sa voix.",
    "Une promesse affichée, c’est presque un contrat.",
    "Ça négocie sec du côté des tomates.",
    "Tout le monde veut partager. C’est louche.",
    "Mettez-vous d’accord. Ou faites semblant.",
    "Les promesses sont gratuites, le chocolat non.",
    "Parlez plus fort, le coffre écoute.",
    "Une seule main, et tout le coffre disparaît.",
    "À plusieurs à rafler, on se cogne. Pensez-y.",
  ],
  choix: [
    "Cachez votre écran. Même à votre moitié.",
    "On choisit. Et on garde le même visage.",
    "À côté, ça regarde. Et ça fait semblant de rien.",
    "Le doigt sur l’écran, la main sur le cœur.",
    "Plus un regard. Enfin, si, un petit.",
    "C’est le moment de tenir parole. Ou pas.",
    "Les cloches sont prêtes. Et vous\u00a0?",
    "Personne ne vous juge. Pas encore.",
    "Un seul doigt, et des années d’amitié.",
    "Le chocolat n’attend pas.",
    "Chut, ça réfléchit très fort.",
    "Dernière chance de rester sympathique.",
  ],
  revelation: [
    "On lève les cloches, une par une.",
    "Qui a gardé les mains propres\u00a0?",
    "Les cloches ne mentent jamais.",
    "On respire, et on soulève.",
    "Voyons qui aura encore du dessert dimanche.",
    "Regardez les visages, pas les cloches.",
    "Attention, une main peut en sortir.",
    "C’est l’heure des comptes et des moustaches.",
    "Sous les cloches, la vérité. Un peu collante.",
    "Personne ne quitte la table.",
    "Le suspense est au lait.",
    "Voilà ce que valait votre parole.",
  ],
  partage: [
    "Tout le monde partage. On se croirait à Noël.",
    "Zéro main dans le coffre. C’est presque suspect.",
    "Une table honnête\u00a0! Prenez une photo.",
    "Chacun sa part. Personne n’y croyait.",
    "Le coffre est ému. Il n’a pas l’habitude.",
    "Que des gens bien ici. Pour cette fois.",
    "Pas une seule trahison. Tout le monde va bien\u00a0?",
    "Personne n’a craqué. Même pas un petit doigt.",
    "Un coffre vidé sans une seule bosse. C’est rare.",
    "Tout le monde s’est tenu. Le coffre n’en revient pas.",
    "Partage réussi. On recommence, ou on se méfie\u00a0?",
  ],
  rafle: [
    "{a} repart avec le coffre. Tout le coffre.",
    "{a} avait une main libre. Une seule a suffi.",
    "{a} a du chocolat jusqu’aux oreilles.",
    "Merci pour votre générosité, signé {a}.",
    "{a} dit pardon la bouche pleine.",
    "{a} n’a rien laissé, même pas le papier.",
    "Vous partagiez\u00a0? {a}, non.",
    "Tout pour {a}, les miettes pour les autres.",
    "{a} mâche. La table compte ses amis.",
    "Le coffre est vide. {a} regarde ailleurs.",
  ],
  mensonge: [
    "{a} avait promis. {a} avait très faim.",
    "Promesse rompue\u00a0: {a} mange, la table digère.",
    "{a} a juré, puis {a} a tout pris.",
    "Notez bien\u00a0: {a} ment avec le sourire.",
    "La parole de quelqu’un a fondu. Bonjour, {a}.",
    "{a} a dit «\u00a0je partage\u00a0». C’était une blague.",
  ],
  /** Plusieurs ont raflé, quelqu’un a partagé : des bosses pour les uns, la moitié du coffre pour les autres. Dire les deux, ou rester vrai pour les deux. */
  bagarre: [
    "Qui partage ramasse. Qui rafle se masse le front.",
    "Ça se cogne en haut, ça ramasse en bas.",
    "Des bosses d’un côté, des pièces de l’autre.",
    "Trop de mains\u00a0! Le partage ramasse la moitié.",
    "Boum\u00a0! Et le partage se sert tranquillement.",
    "Pendant que ça se cogne, le partage ramasse.",
    "La moitié pour qui partage, des bosses pour qui rafle.",
    "Plusieurs mains, un coffre, zéro coordination.",
    "La gourmandise a la tête dure. Heureusement.",
    "Partager rapportait plus que se cogner. À méditer.",
  ],
  /** Tout le monde a raflé : personne ne touche au coffre. */
  rafleGenerale: [
    "Trop de mains\u00a0! Tout le monde s’est cogné.",
    "Tout le monde a raflé. Personne n’a le coffre.",
    "Que des mains, pas une assiette. Quelle équipe.",
    "Coffre intact, bosses pour tout le monde.",
    "Le coffre a résisté. Les fronts, un peu moins.",
    "Une bosse pour toi, une bosse pour moi.",
    "Boum. Des bosses partout, et le coffre reste plein.",
  ],
  /** Une part que personne ne touche : sans un mot de la télé, la table croirait à une erreur. */
  absent: ["{a} n’a pas choisi\u00a0: sa part va au prochain coffre."],
  absents: ["Places vides\u00a0: leurs parts vont au prochain coffre."],
  absentFin: ["Pas de choix, pas de part\u00a0: elle reste au fond."],
  /** Plusieurs coffres à la fois : la phrase reste vraie quoi qu’il se soit passé dans chacun. Sert aussi quand une réserve est vide. */
  duos: [
    "Chaque coffre a sa petite histoire.",
    "On compte les pièces, et les amis qui restent.",
    "Il y aura des discussions dans la voiture.",
    "Autant de coffres, autant de versions des faits.",
    "Gardez votre calme, la vaisselle est fragile.",
    "Tout est noté. Les pions n’oublient rien.",
  ],
} as const satisfies Record<string, readonly string[]>;

export type InstantPomme = keyof typeof RESERVE;
export const PHRASES_POMME: Readonly<Record<InstantPomme, readonly string[]>> = RESERVE;

const REGLES: ReadonlySet<InstantPomme> = new Set<InstantPomme>(["absent", "absents", "absentFin"]);

/** Ce que dit la télé d’une partie. `melanger` : le hasard du jeu. Réserve épuisée : une chaîne vide. */
export function creerConteur(melanger: <T>(liste: readonly T[]) => T[]): (instant: InstantPomme, a?: string) => string {
  // Tout est mélangé d’avance : le hasard du jeu ne dépend jamais de ce qui a été dit, donc de ce qui a été choisi.
  const paquets = new Map((Object.keys(RESERVE) as InstantPomme[]).map((i) => [i, melanger<string>(PHRASES_POMME[i])]));
  // Une fonction en remplacement : un pseudo contenant « $& » reste tel quel.
  return (instant, a = "") => {
    // Une règle à dire se répète autant qu’il le faut ; une blague, jamais.
    const texte = REGLES.has(instant) ? PHRASES_POMME[instant][0] : paquets.get(instant)?.pop();
    return (texte ?? "").replaceAll("{a}", () => a);
  };
}
