// Les mots de « Trait pour trait », écrits pour ce jeu : dessinables, connus de 10 à 70 ans, de 3 à 14 lettres, sans marque,
// sans personnage, rien de méchant. Trois listes, du plus facile au plus difficile à dessiner et à reconnaître. Aucun thème n’est
// donné aux joueurs : un mot qui ne se devine qu’avec un indice, ou que tout le monde ne connaît pas, n’a pas sa place ici.
// « vélo=bicyclette » : le premier mot est celui qu’on dessine, les suivants sont acceptés aussi.

export type Difficulte = 0 | 1 | 2;

export interface MotTrait {
  /** Tel qu’on l’affiche, en capitales sans accents : « ETOILE DE MER ». */
  mot: string;
  difficulte: Difficulte;
  /** Toutes les réponses justes, en A-Z sans séparateur ; la première est le mot lui-même. */
  formes: readonly string[];
}

/** Une ligne par famille, pour s’y retrouver en les relisant. */
const LISTE: readonly [facile: readonly string[], moyen: readonly string[], difficile: readonly string[]] = [
  [
    "chat, chien, poisson, oiseau, lapin, souris, vache, cochon=porc, canard, escargot, papillon, araignée, tortue, serpent, abeille, éléphant, girafe, mouton, poule, coccinelle",
    "pomme, banane, fraise, cerise, carotte, pizza, gâteau, œuf, glace, fromage, pain=baguette, citron, poire, champignon, bonbon, raisin, frites, croissant, sandwich",
    "lit, table, chaise, porte, fenêtre, lampe, clé=clef, télévision=télé=téléviseur, canapé=sofa, escalier, miroir, livre, tasse, cuillère, fourchette, couteau, bougie, horloge=pendule",
    "soleil, lune, étoile, arbre, fleur, nuage, montagne, feuille, pluie, herbe, sapin, arc-en-ciel, neige=flocon, feu=flamme",
    "voiture=auto=automobile, vélo=bicyclette, bateau, avion, train, fusée, camion, autobus=bus, moto=motocyclette, roue",
    "main, pied, œil, nez, bouche, dent, oreille, cheveux, jambe, bras",
    "chapeau, chaussure, pantalon, robe, lunettes, chaussette, gant=moufle, jupe, écharpe, bonnet",
    "ballon, crayon, ciseaux, cadeau, téléphone=portable, valise, drapeau, lettre=enveloppe, corde, panier",
    "roi, reine, pirate, clown, robot, fantôme, princesse, bébé, sorcière, cuisinier=chef",
    "maison, école, château, pont, tente, route, jardin, igloo, ferme, tour",
    "dormir, manger, courir, nager, pleurer, lire",
    "football=foot, tennis, ski, balançoire, guitare, tambour, piano, cerf-volant, luge, toboggan",
  ],
  [
    "crabe, pingouin=manchot, requin, baleine, dauphin, grenouille=crapaud, hérisson, chouette=hibou, singe, lion, tigre, zèbre, crocodile=alligator, kangourou, pieuvre=poulpe, chenille, fourmi, coq, ours, renard, écureuil, cheval, chameau=dromadaire, autruche, panda, perroquet, chauve-souris",
    "ananas, pastèque, tomate, hamburger, crêpe, spaghetti, sucette, tarte, maïs, melon, salade, saucisse, brochette, soupe, orange, kiwi, popcorn, petit pois, citrouille=potiron, chocolat",
    "baignoire, douche, brosse à dents, savon, oreiller=coussin, échelle=escabeau, balai, poubelle, casserole, théière, bouteille, robinet, réveil, lavabo, cheminée, toilettes, rideau, tapis, armoire=placard, étagère, aspirateur, fauteuil",
    "volcan, cactus, île, palmier=cocotier, rivière=fleuve, cascade=chute d’eau, éclair=foudre, tornade=cyclone, rose, tournesol, tulipe, nid, plage, grotte=caverne, forêt=bois, vague, planète, coquillage, rocher, boule de neige, trèfle, marguerite, buisson",
    "hélicoptère, tracteur, sous-marin, trottinette, montgolfière, planche à voile, ambulance, métro, tramway=tram, barque, feu rouge, parachute, ancre, pneu, casque, voilier, poussette, brouette",
    "barbe, moustache, squelette, doigt, genou, langue, ventre, cœur, coude, sourcil, sourire",
    "cravate, ceinture, botte, parapluie, sac à dos, bague=anneau, collier, couronne, maillot de bain, casquette, montre, manteau, bouton, pyjama",
    "marteau, scie, loupe, aimant, boussole, ampoule, appareil photo, ordinateur, clavier, jumelles, cloche, sablier, trésor, flèche, pinceau, calculatrice, microphone=micro, cintre, biberon, peigne, seau, pelle",
    "pompier, policier, docteur=médecin, chevalier, ninja, sirène, astronaute=cosmonaute, magicien, dragon, licorne, facteur, vampire, momie, jardinier, coiffeur, ange, fée, peintre, extraterrestre, mariée",
    "phare, moulin, église, cirque, pyramide, prison, piscine, aéroport, gare, hôpital, port, puits, cabane, tunnel, cinéma, stade, manège=carrousel, restaurant",
    "danser, pêcher, sauter, skier, tomber, grimper=escalader, rire, chanter, dessiner, boire, téléphoner, patiner, marcher, arroser, plonger",
    "basketball=basket, bowling, échecs, boxe, golf, rugby, surf, pétanque=boules, billard, puzzle, marelle, dominos, médaille, trompette, violon, flûte, masque, guirlande, feu d’artifice, trampoline",
  ],
  [
    "caméléon, flamant rose=flamant, paon, castor, hippocampe, méduse, libellule, toucan, rhinocéros, hippopotame, koala, taupe, homard, scorpion, cygne, lézard, étoile de mer",
    "aubergine, artichaut, avocat, beignet=donut, brocoli, radis, confiture, omelette, sushi, gaufre, miel, asperge, barbe à papa, noix de coco, poireau, limonade, poivron, noix",
    "tire-bouchon, fer à repasser, machine à laver=lave-linge, réfrigérateur=frigo, ventilateur, grille-pain, passoire, interrupteur, radiateur, cadenas, hamac, berceau, dentifrice, serrure",
    "iceberg, dinosaure, tempête, ruche, falaise, racine, avalanche, désert, météorite, cerisier",
    "radeau, téléphérique, caravane, pelleteuse, grue, canoë=kayak, locomotive, autoroute, traîneau, parking",
    "cerveau, empreinte, nombril, épaule, muscle, talon, grimace, tresse=natte, ongle, poignet",
    "nœud papillon, bretelles, sandale, capuche, cape, perruque, éventail, tablier, lacet, pantoufle=chausson",
    "télescope, microscope, tournevis, trombone, épouvantail, balance, thermomètre, satellite, tondeuse, arrosoir, agrafeuse, télécommande, tirelire",
    "dentiste, acrobate, jongleur, plongeur, photographe, détective, arbitre, bûcheron, viking, danseuse=ballerine, boulanger, serveur",
    "labyrinthe, station-service, gratte-ciel, bibliothèque, usine, théâtre, pharmacie, grenier, boulangerie, supermarché",
    "jongler, éternuer, ronfler, applaudir, bâiller, déménager, chatouiller, siffler, camper, tricoter, photographier, rêver, saluer",
    "escalade, badminton, marionnette, tir à l’arc, cache-cache, gymnastique, hockey, accordéon, harpe, saxophone, xylophone, batterie, corde à sauter",
  ],
];

/** En capitales sans accents, séparateurs gardés : « étoile de mer » → « ETOILE DE MER ». */
export const enCapitales = (texte: string): string =>
  texte.toUpperCase().replace(/Œ/g, "OE").replace(/Æ/g, "AE").normalize("NFD").replace(/\p{M}/gu, "");

/** Les seules lettres : « ETOILEDEMER ». C’est ce qu’on compare. */
export const compacter = (texte: string): string => enCapitales(texte).replace(/[^A-Z]/g, "");

export const MOTS: readonly MotTrait[] = LISTE.flatMap((familles, difficulte) =>
  familles.flatMap((texte) =>
    texte.split(", ").map((entree): MotTrait => {
      const [mot = "", ...autres] = entree.split("=");
      return { mot: enCapitales(mot), difficulte: difficulte as Difficulte, formes: [mot, ...autres].map(compacter) };
    }),
  ),
);

export type Verdict = "faux" | "presque" | "juste";

const ARTICLE = /^(?:LES?|LA|UNE?|DES?|DU|L)[ -]+(?=[A-Z])/;

/** Le pluriel évident d’un mot vaut son singulier : POMMES, GATEAUX, CHEVAUX. Trop court pour en juger : tel quel. */
function singulier(forme: string): string {
  if (forme.length < 4) return forme;
  return /[^E]AUX$/.test(forme) ? `${forme.slice(0, -3)}AL` : forme.replace(/[SX]$/, "");
}

/** Une lettre changée, oubliée ou en trop, ou deux voisines échangées. */
export function aUneLettrePres(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

/** « Presque » commence à quatre lettres : MER et MUR ne se ressemblent pas. */
const PRESQUE_MIN = 4;

/** Ce que vaut une réponse. `montrable` : elle peut passer à la télé sans souffler le mot. */
export function juger(essai: string, mot: MotTrait): { verdict: Verdict; montrable: boolean } {
  const texte = enCapitales(essai).trim();
  const lectures = [texte, texte.replace(ARTICLE, "")].map(compacter);
  const pareil = (a: string, b: string): boolean => a === b || singulier(a) === singulier(b);
  if (lectures.some((l) => mot.formes.some((f) => pareil(l, f)))) return { verdict: "juste", montrable: false };
  const proche = lectures.some((l) => mot.formes.some((f) => f.length >= PRESQUE_MIN && aUneLettrePres(l, f)));
  // « GROS CHAT » contient la réponse : dite à la télé, elle la donnerait.
  const morceaux = texte.split(/[ -]+/);
  const dedans = morceaux.length > 1 && morceaux.some((m) => mot.formes.some((f) => pareil(m, f)));
  if (proche || dedans) return { verdict: "presque", montrable: false };
  return { verdict: "faux", montrable: !lectures.some((l) => mot.formes.some((f) => l.includes(f))) };
}
