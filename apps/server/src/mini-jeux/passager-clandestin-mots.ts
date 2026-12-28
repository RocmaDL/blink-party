// Les mots de « Passager clandestin » : les 144 mots de `contenu/mot-de-travers.json` (tous les motA et motB), recopiés
// ici parce qu’un mini-jeu ne lit aucun fichier. Rangés par thème, avec des indices d’un mot par thème pour les bots de
// l’équipage, et des mots vagues pour le passager (ses idées de bluff, au téléphone, et son bot).

export interface ThemePassager {
  mots: readonly string[];
  /** Indices plausibles pour n’importe quel mot du thème, jamais égaux à l’un d’eux. */
  indices: readonly string[];
}

const liste = (texte: string): string[] => texte.split(",").map((m) => m.trim());

export const THEMES: readonly ThemePassager[] = [
  {
    mots: liste("pomme, poire, pêche, prune, fraise, framboise, cerise, abricot, orange, mandarine, citron, pamplemousse, raisin, figue, melon, pastèque, mangue, papaye, kiwi, banane"),
    indices: liste("fruit, sucré, juteux, vitamine, dessert, verger, marché, compote, confiture, pépin, arbre, été, jus, goûter, épluche"),
  },
  {
    mots: liste(
      "boulanger, pâtissier, plombier, électricien, facteur, livreur, vétérinaire, dentiste, pompier, policier, boucher, poissonnier, jardinier, fleuriste, libraire, bibliothécaire, pilote, capitaine, couturier, coiffeur, médecin, infirmier, peintre, maçon, serveur, cuisinier, juge, avocat, acteur, chanteur, agriculteur, éleveur, mécanicien, carrossier, photographe, cinéaste, horloger, bijoutier, musicien, compositeur",
    ),
    indices: liste("métier, travail, uniforme, boutique, atelier, diplôme, salaire, patron, client, service, apprenti, horaires, vocation"),
  },
  {
    mots: liste(
      "lama, alpaga, phoque, otarie, léopard, guépard, crocodile, alligator, abeille, guêpe, hibou, chouette, canard, oie, zèbre, cheval, dauphin, requin, tortue, lézard, mouton, chèvre, loup, renard, castor, loutre, corbeau, corneille, papillon, libellule, dinde, poulet, souris, hamster, grenouille, crapaud",
    ),
    indices: liste("animal, pattes, sauvage, ferme, zoo, nature, cri, queue, documentaire, bestiole, troupeau, terrier, élevage"),
  },
  {
    mots: liste(
      "marteau, tournevis, fourchette, cuillère, bol, tasse, valise, sac à dos, carnet, cahier, chaise, fauteuil, théière, cafetière, oreiller, couette, brosse, peigne, poêle, casserole, fenêtre, porte, armoire, commode, savon, shampoing, crayon, stylo, pinceau, rouleau, botte, sandale, chaussette, gant, tapis, rideau, lampe, bougie",
    ),
    indices: liste("objet, maison, quotidien, pratique, rangement, magasin, utile, tiroir, matin, bricolage, placard, ménage"),
  },
  {
    mots: liste("vélo, trottinette, bus, tramway"),
    indices: liste("rouler, trajet, ville, roues, transport, vitesse, ticket, arrêt, guidon"),
  },
  {
    mots: liste("violon, violoncelle, guitare, ukulele, flûte, clarinette"),
    indices: liste("musique, concert, orchestre, notes, mélodie, solfège, conservatoire, partition"),
  },
];

/** Tous les mots, dans l’ordre des thèmes. */
export const MOTS: readonly string[] = THEMES.flatMap((t) => t.mots);

/** Mots vagues qui vont avec presque tout : de quoi bluffer sans connaître le mot. */
export const VAGUES: readonly string[] = liste(
  "souvent, pratique, petit, grand, joli, simple, connu, partout, normal, classique, rapide, solide, ancien, moderne, coloré, rond, léger, lourd, doux, rare, commun, familier, courant, naturel, populaire, agréable, curieux, important, typique, discret, célèbre, vivant, dehors, dedans, ensemble, enfance, vacances, cadeau, souvenir, saison",
);
