// Fiches de la vitrine (/dev/vitrine) : tout ce qu’un joueur peut voir ou entendre, une fiche par élément.
// Règle (DESIGN.md, « Vitrine ») : un asset, un jeton ou une icône qui s’ajoute ici a sa fiche, sinon `vitrine.test.ts`
// échoue. Clé : le chemin du fichier depuis la racine du dépôt, le nom du jeton (`--c-blink`) ou `icone:<nom>`.
// Trois familles reprennent une source qui existe déjà, pour ne rien recopier : les sons (`public/son/manifeste.json`,
// champ `usage`), les objets (`OBJET` de `lib/libelles.ts`) et les images de Mème pas peur (`IMAGES`, texte `alt`).

import { OBJET } from "../../lib/libelles";
import manifeste from "../../../public/son/manifeste.json";
import { IMAGES as IMAGES_MEME } from "../../../../server/src/mini-jeux/meme-pas-peur-contenu";
import { PAYS } from "../../../../server/src/mini-jeux/grand-quiz/pays";

export interface Fiche {
  /** Nom court, tel qu’on en parle dans l’équipe. */
  nom: string;
  /** Ce que c’est, ce que ça dit au joueur. */
  role: string;
  /** Où le joueur le voit (ou l’entend). */
  ou: string;
}

const f = (nom: string, role: string, ou: string): Fiche => ({ nom, role, ou });

// ---------------------------------------------------------------------------------------------------------------------
// Jetons (apps/web/src/styles/tokens.css)
// ---------------------------------------------------------------------------------------------------------------------
const PARTOUT = "Partout : télé et téléphones";
const DECOR = "Décor du plateau, jamais du texte ni de l’interface";
const TELE = "Télé";
const TEL = "Téléphones";
const PREVU = "Prévu pour tous les écrans ; aucun écran web ne lit ce jeton aujourd’hui";
const PREVU_GODOT = "Prévu pour la télé ; aucun écran web ne le lit, le plateau Godot a ses propres valeurs";

const JETONS: Record<string, Fiche> = {
  "--c-outremer": f("Outremer", "Le ciel : fond uni du plateau télé.", "Fond de la télé"),
  "--c-nuit": f("Nuit", "Fond des téléphones, contour des pions et des cases, texte posé sur une couleur.", PARTOUT),
  "--c-rue": f("Rue", "Le bleu le plus profond : paupières des transitions, relief des boutons.", PARTOUT),
  "--c-releve": f("Ciel relevé", "Panneaux et cartes posés sur le fond.", PARTOUT),
  "--c-trait": f("Trait", "Bordures sur fond sombre, jamais du texte (3,54:1 sur outremer).", PARTOUT),
  "--c-lampe": f("Lampe", "Texte principal, crème (13,03:1 sur outremer).", PARTOUT),
  "--c-brume": f("Brume", "Texte secondaire et case générique.", PARTOUT),
  "--c-store": f("Store", "Case rouge, perte, erreur.", PARTOUT),
  "--c-vitrine": f("Vitrine", "Couronne de Mira, décor seulement.", "Prévu pour Mira ; aucun écran web ne lit ce jeton aujourd’hui (la couronne est dans mira.svg)"),
  "--c-blink": f("Jaune Blink", "Le jaune du Blink et de lui seul : icône, case Blink, bouton « Acheter un Blink ».", PARTOUT),
  "--c-argent": f("Argent", "Les pièces, jamais jaunes.", "Pièces, télé et téléphones"),
  "--c-argent-fonce": f("Argent foncé", "Ombre et tranche des pièces argentées.", "Pièces"),
  "--c-case-bleue": f("Case bleue", "Case où l’on gagne des pièces.", "Plateau et carte du téléphone"),
  "--c-case-rouge": f("Case rouge", "Case où l’on perd des pièces (même valeur que Store).", "Plateau et carte du téléphone"),
  "--c-boutique": f("Turquoise Station", "La Station (boutique) : sa case, son volet.", "Plateau, Station"),
  "--c-chaos": f("Rose Chaos", "Case Chaos.", "Plateau et carte du téléphone"),
  "--c-chaos-fond": f("Cœur noir du Chaos", "Fond presque noir de la case Chaos, sous la tête de mort crème (17,8:1).", "Plateau et carte du téléphone"),
  "--c-serre": f("Vert Serre", "Case Serre : achat d’une Graine.", "Plateau et carte du téléphone"),
  "--c-lunette": f("Crème Lunette", "Case Lunette : envoyer le Blink dans un quartier.", "Plateau et carte du téléphone"),
  "--c-cueillette": f("Orange Cueillette", "Case Cueillette : le pommier.", "Plateau et carte du téléphone"),
  "--c-citerne": f("Lagon Citerne", "Case Citerne : les pièces perdues par tous.", "Plateau et carte du téléphone"),
  "--c-feuille": f("Feuille", "Feuille de la pomme, décor de la case Cueillette.", "Case Cueillette"),
  "--c-generique": f("Case générique", "Couleur par défaut d’une future case (brume).", PREVU),
  "--c-anneau-bleue": f("Anneau bleu", "Anneau intérieur de la case bleue (décor).", PREVU),
  "--c-anneau-rouge": f("Anneau rouge", "Anneau intérieur de la case rouge (décor).", PREVU),
  "--c-anneau-boutique": f("Anneau Station", "Anneau intérieur de la case Station (décor).", PREVU),
  "--d-ambre": f("Ambre", "Lumière chaude du décor.", DECOR),
  "--d-terre": f("Terre", "Terre du décor.", DECOR),
  "--d-braise": f("Braise", "Terre cuite foncée du décor.", DECOR),
  "--d-allee": f("Allée", "Anneaux et allées du plan, sous les cases.", DECOR),
  "--j-tomate": f("Joueur tomate", "Couleur de joueur n° 1, avec l’Anneau par défaut.", "Pion, pastille, ligne de score, téléphone du joueur"),
  "--j-ciel": f("Joueur ciel", "Couleur de joueur n° 2, avec le Croissant par défaut.", "Pion, pastille, ligne de score, téléphone du joueur"),
  "--j-pomme": f("Joueur pomme", "Couleur de joueur n° 3, avec la Comète par défaut.", "Pion, pastille, ligne de score, téléphone du joueur"),
  "--j-lilas": f("Joueur lilas", "Couleur de joueur n° 4, avec le Caillou par défaut ; aussi la case Pie.", "Pion, pastille, ligne de score, téléphone du joueur"),
  "--j-mandarine": f("Joueur mandarine", "Couleur de joueur n° 5, avec le Soleil par défaut.", "Pion, pastille, ligne de score, téléphone du joueur"),
  "--j-lagon": f("Joueur lagon", "Couleur de joueur n° 6, avec le Nuage par défaut.", "Pion, pastille, ligne de score, téléphone du joueur"),
  "--j-rose": f("Joueur rose", "Couleur de joueur n° 7, avec le Satellite par défaut.", "Pion, pastille, ligne de score, téléphone du joueur"),
  "--j-lune": f("Joueur lune", "Couleur de joueur n° 8, avec la Fusée par défaut.", "Pion, pastille, ligne de score, téléphone du joueur"),
  "--fond": f("Fond", "Rôle : fond de page (outremer).", PARTOUT),
  "--fond-profond": f("Fond profond", "Rôle : fond le plus sombre (nuit).", PARTOUT),
  "--surface": f("Surface", "Rôle : panneau posé sur le fond (ciel relevé).", PARTOUT),
  "--texte": f("Texte", "Rôle : texte principal (lampe).", PARTOUT),
  "--texte-doux": f("Texte doux", "Rôle : texte secondaire (brume).", PARTOUT),
  "--trait": f("Trait (rôle)", "Rôle : bordure.", PARTOUT),
  "--trait-discret": f("Trait discret", "Rôle : séparateur léger, brume à 22 %.", PREVU),
  "--joueur": f("Couleur du joueur", "Rôle : remplacée par la couleur du joueur sur son téléphone.", TEL),
  "--joueur-texte": f("Texte sur joueur", "Rôle : texte posé sur la couleur du joueur (nuit).", TEL),
  "--gain": f("Gain", "Rôle : « +3 », avec signe, flèche et pièce, pas de vert.", PREVU),
  "--perte": f("Perte", "Rôle : « −3 », signe moins et mouvement vers le bas.", PARTOUT),
  "--erreur": f("Erreur", "Rôle : message d’erreur.", PARTOUT),
  "--focus": f("Focus", "Rôle : contour du focus clavier, crème (pas le jaune).", PARTOUT),
  "--selection-fond": f("Sélection (fond)", "Rôle : fond du texte sélectionné.", PARTOUT),
  "--selection-texte": f("Sélection (texte)", "Rôle : texte sélectionné.", PARTOUT),
  "--police-titre": f("Unbounded", "Titres, chiffres, logo (600, 700, 800).", PARTOUT),
  "--police-texte": f("Atkinson Hyperlegible Next", "Texte, pseudos, consignes (400, 700).", PARTOUT),
  "--police-code": f("Atkinson Hyperlegible Mono", "Code de partie (700).", "Lobby (télé) et écran pour rejoindre"),
  "--tv-echelle": f("Échelle télé", "Multiplie les tailles de la télé : 1,25 pour une petite télé ou vue de loin.", TELE),
  "--tv-min": f("Texte télé minimal", "Plancher absolu du texte télé : 36 px.", TELE),
  "--tv-texte": f("Texte télé", "Consignes, récap : 44 px.", TELE),
  "--tv-chiffre": f("Chiffre télé", "Pièces, Blinks, rangs mis en avant : 56 px.", TELE),
  "--tv-titre": f("Titre télé", "Titres : 80 px.", TELE),
  "--tv-affiche": f("Affiche télé", "Nom du mini-jeu, gagnant : 136 px.", TELE),
  "--tv-code": f("Code télé", "Code court du lobby : 150 px.", "Lobby (télé)"),
  "--tel-min": f("Texte minimal téléphone", "15 px au plus petit.", TEL),
  "--tel-texte": f("Texte téléphone", "Texte courant : 17 px.", TEL),
  "--tel-label": f("Étiquette téléphone", "Étiquettes de champ : 15 px.", TEL),
  "--tel-bouton": f("Texte de bouton", "Texte des boutons : 20 px.", TEL),
  "--tel-titre": f("Titre téléphone", "Titres : 28 px.", TEL),
  "--tel-chiffre": f("Chiffre téléphone", "Chiffres mis en avant : 30 px.", TEL),
  "--tel-geant": f("Chiffre géant", "Très gros chiffre : 64 px.", TEL),
  "--interligne-titre": f("Interligne des titres", "1,08.", PARTOUT),
  "--interligne-texte": f("Interligne du texte", "1,5.", PARTOUT),
  "--approche-titre": f("Approche des titres", "−0,02 em.", PARTOUT),
  "--approche-capitales": f("Approche des capitales", "0,12 em pour un texte tout en capitales.", PREVU),
  "--e-1": f("Espace 1", "4 px.", PARTOUT),
  "--e-2": f("Espace 2", "8 px.", PARTOUT),
  "--e-3": f("Espace 3", "12 px.", PARTOUT),
  "--e-4": f("Espace 4", "16 px.", PARTOUT),
  "--e-5": f("Espace 5", "24 px.", PARTOUT),
  "--e-6": f("Espace 6", "32 px.", PARTOUT),
  "--e-7": f("Espace 7", "48 px.", PARTOUT),
  "--e-8": f("Espace 8", "64 px.", PARTOUT),
  "--e-9": f("Espace 9", "96 px.", PREVU),
  "--tv-marge-x": f("Zone sûre (côtés)", "96 px à gauche et à droite de la télé.", TELE),
  "--tv-marge-y": f("Zone sûre (haut et bas)", "54 px en haut et en bas de la télé.", TELE),
  "--tel-marge": f("Marge téléphone", "20 px autour de l’écran du téléphone.", TEL),
  "--r-champ": f("Rayon de champ", "8 px.", "Champs de saisie"),
  "--r-bouton": f("Rayon de bouton", "16 px.", "Boutons"),
  "--r-carte": f("Rayon de carte", "22 px.", "Cartes"),
  "--r-panneau": f("Rayon de panneau", "32 px.", "Panneaux"),
  "--r-pastille": f("Pastille", "999 px : bords tout ronds.", "Pastilles (pseudos, compteurs)"),
  "--trait-pion": f("Contour des pions", "6 unités nuit autour des pions et des cases (boîte de 120).", PREVU_GODOT),
  "--trait-panneau": f("Bordure de panneau", "3 px de Trait.", "Panneaux"),
  "--ombre-relief": f("Relief", "Ombre pleine sous un bouton au repos, sans flou.", "Boutons"),
  "--ombre-relief-presse": f("Relief pressé", "Ombre d’un bouton enfoncé (le bouton descend de 4 px).", "Boutons"),
  "--tv-pion": f("Pion télé", "88 px sur le plateau.", PREVU_GODOT),
  "--tv-case": f("Case télé", "96 px de diamètre.", PREVU_GODOT),
  "--tv-case-blink": f("Case Blink télé", "128 px de diamètre.", PREVU_GODOT),
  "--tv-etiquette-h": f("Étiquette télé", "Hauteur d’une pastille de pseudo : 52 px.", TELE),
  "--tel-cible-min": f("Cible tactile", "48 px au moins.", TEL),
  "--tel-bouton-h": f("Bouton principal", "64 px de haut.", TEL),
  "--tel-bouton-de": f("Bouton du dé", "Disque de 200 px.", "Téléphone, à son tour"),
  "--d-instant": f("Instant", "120 ms.", PARTOUT),
  "--d-court": f("Court", "200 ms.", PARTOUT),
  "--d-moyen": f("Moyen", "360 ms.", PARTOUT),
  "--d-long": f("Long", "700 ms, le pas d’un pion.", PREVU),
  "--d-clin": f("Clin d’œil", "470 ms : fermeture 90, tenue 120, ouverture 260.", "Le Blink"),
  "--d-paupiere": f("Paupières", "600 ms : 220 fermeture, 100 noir, 280 ouverture.", PREVU),
  "--d-gain": f("Gain de pièces", "900 ms.", PARTOUT),
  "--d-achat-blink": f("Achat d’un Blink", "2,4 s (DESIGN.md donne 5,2 s pour la scène de la télé).", PREVU),
  "--d-evenement-max": f("Événement maximal", "15 s au plus pour un gros événement.", PREVU),
  "--courbe-sortie": f("Courbe de sortie", "Arrivée douce.", PARTOUT),
  "--courbe-paupiere": f("Courbe des paupières", "Entrée-sortie.", "Transitions"),
  "--courbe-rebond": f("Courbe de rebond", "Dépasse un peu puis revient.", PARTOUT),
  "--z-plateau": f("Plan du plateau", "0.", TELE),
  "--z-pions": f("Plan des pions", "10.", PREVU_GODOT),
  "--z-etiquettes": f("Plan des étiquettes", "20.", PREVU_GODOT),
  "--z-hud": f("Plan de l’affichage", "100 : score, tour, vedette.", TELE),
  "--z-scene": f("Plan des scènes", "200 : grands moments.", TELE),
  "--z-paupieres": f("Plan des paupières", "1000 : la transition passe devant tout.", PARTOUT),
};

// ---------------------------------------------------------------------------------------------------------------------
// Icônes au trait du composant Icone (apps/web/src/composants/icone)
// ---------------------------------------------------------------------------------------------------------------------
const ICONES: Record<string, Fiche> = {
  "icone:coche": f("Coche", "Fait, validé, prêt.", PARTOUT),
  "icone:croix": f("Croix", "Fermer, refuser, raté.", PARTOUT),
  "icone:plus": f("Plus", "Ajouter, gain.", PARTOUT),
  "icone:moins": f("Moins", "Retirer, perte.", PARTOUT),
  "icone:alerte": f("Alerte", "Attention : un problème à régler.", PARTOUT),
  "icone:info": f("Info", "Une information.", PARTOUT),
  "icone:carte": f("Carte", "Ouvrir la carte du plateau.", TEL),
  "icone:autre": f("Autre", "Changer, recommencer (deux flèches en cercle).", PARTOUT),
  "icone:sac": f("Sac", "Mes objets.", "Téléphone : onglet « Mes objets » (Onglets)"),
  "icone:ticket": f("Ticket", "Les paris sur le dé.", "Téléphone : onglet « Paris » (Onglets)"),
  "icone:viser": f("Viser", "Recentrer la carte sur soi ou sur le Blink.", "Téléphone : boutons « Moi » et « Blink » de la carte (CartePlateau)"),
  "icone:enregistrer": f("Enregistrer", "Garder un souvenir sur son téléphone (flèche vers un trait).", "Téléphone : album de souvenirs (Album)"),
  "icone:bas": f("Chevron bas", "Déplier, aller en bas.", PARTOUT),
  "icone:haut": f("Chevron haut", "Replier, aller en haut.", PARTOUT),
  "icone:gauche": f("Chevron gauche", "Précédent, retour.", PARTOUT),
  "icone:droite": f("Chevron droite", "Suivant.", PARTOUT),
};

// ---------------------------------------------------------------------------------------------------------------------
// Fichiers : SVG de la direction artistique, icônes d’app, objets, modèles 3D, images de mini-jeux
// ---------------------------------------------------------------------------------------------------------------------
const DA = "apps/web/public/da/";
const PION_PLAT = "Téléphones (pion du joueur, profil, listes), généré dans src/da/svg.generated.ts";
const LOGO_DA = "Fichier de la direction artistique (04-identite.md), pas chargé par le site aujourd’hui";
const ASTRES: [string, string, string][] = [
  ["anneau", "Anneau", "tomate"],
  ["croissant", "Croissant", "ciel"],
  ["comete", "Comète", "pomme"],
  ["caillou", "Caillou", "lilas"],
  ["soleil", "Soleil", "mandarine"],
  ["nuage", "Nuage", "lagon"],
  ["satellite", "Satellite", "rose"],
  ["fusee", "Fusée", "lune"],
];

const SVG_DA: Record<string, Fiche> = {
  [`${DA}blink-ouvert.svg`]: f("Blink, œil ouvert", "Le Blink : l’œil jaune, trois cils.", "Télé (Godot : colonne des scores, panneaux, achat, podium, Blinks filants)"),
  [`${DA}blink-ferme.svg`]: f("Blink, œil fermé", "Le Blink pendant le clin d’œil.", LOGO_DA),
  [`${DA}blink-anime.svg`]: f("Blink animé", "Le Blink qui cligne ; source du composant Blink (src/da).", "Téléphones et télé, partout où le Blink est dessiné en SVG"),
  [`${DA}piece.svg`]: f("Pièce", "Pièce argentée, étoile à huit rais.", "Télé (Godot : scores, Citerne, podium) et téléphones (composant Piece)"),
  [`${DA}mira.svg`]: f("Mira", "La mascotte, couronnée.", "Téléphone (fin, attente), télé (introduction, mini-jeu, fin)"),
  [`${DA}favicon.svg`]: f("Favicon", "Œil sans cils, 32 px.", "Onglet du navigateur"),
  [`${DA}ciel-tuile.svg`]: f("Tuile de ciel", "Étoiles sur outremer, tuile de 960 × 540 raccordable.", LOGO_DA.replace("04-identite", "06-plateau-et-cases")),
  [`${DA}plateau-exemple.svg`]: f("Plateau d’exemple", "Maquette à plat d’un plateau complet.", "Maquette de la direction artistique (06-plateau-et-cases.md), pas vue en jeu"),
  [`${DA}logo-empile-ciel.svg`]: f("Logo empilé, ciel", "Logo sur deux lignes, texte lampe pour fond sombre.", "Écran titre, chargement, lobby"),
  [`${DA}logo-empile-lampe.svg`]: f("Logo empilé, lampe", "Logo sur deux lignes, texte nuit pour fond clair.", LOGO_DA),
  [`${DA}logo-empile-mono.svg`]: f("Logo empilé, une couleur", "Logo sur deux lignes, couleur du texte.", LOGO_DA),
  [`${DA}logo-horizontal-ciel.svg`]: f("Logo horizontal, ciel", "Logo sur une ligne, pour fond sombre.", "Bandeaux et en-têtes (composant Logo)"),
  [`${DA}logo-horizontal-lampe.svg`]: f("Logo horizontal, lampe", "Logo sur une ligne, pour fond clair.", LOGO_DA),
  [`${DA}logo-horizontal-mono.svg`]: f("Logo horizontal, une couleur", "Logo sur une ligne, couleur du texte.", LOGO_DA),
  [`${DA}logo-petit-ciel.svg`]: f("Petit logo, ciel", "Logo compact pour un coin d’écran, fond sombre.", "Coin de la télé, téléphone (composant Logo)"),
  [`${DA}logo-petit-lampe.svg`]: f("Petit logo, lampe", "Logo compact, fond clair.", LOGO_DA),
  [`${DA}logo-petit-mono.svg`]: f("Petit logo, une couleur", "Logo compact, couleur du texte.", LOGO_DA),
  [`${DA}logo-symbole.svg`]: f("Symbole", "L’œil seul sur un carré outremer : icône d’app, partage.", LOGO_DA),
  [`${DA}case-bleue.svg`]: f("Case bleue (à plat)", "Disque bleu, « + ».", "Téléphone : icône de case (IconeCase), carte"),
  [`${DA}case-rouge.svg`]: f("Case rouge (à plat)", "Disque rouge, « − ».", "Téléphone : icône de case (IconeCase), carte"),
  [`${DA}case-blink.svg`]: f("Case Blink (à plat)", "Grand disque jaune à huit rayons, l’œil.", "Téléphone : icône de case (IconeCase)"),
  [`${DA}case-boutique.svg`]: f("Case Station (à plat)", "Carré arrondi turquoise, devanture.", "Téléphone : icône de case (IconeCase)"),
  ["apps/plateau-godot/assets/pictos/case-chaos.svg"]: f("Case Chaos, tête de mort (à plat)", "Tête de mort crème sur cœur noir, cerclée de rose : la case Chaos du plateau.", "Télé : plateau (Godot)"),
  [`${DA}case-chaos.svg`]: f("Case Chaos (à plat)", "Disque festonné rose, spirale.", "Téléphone : icône de case (IconeCase)"),
  [`${DA}case-generique.svg`]: f("Case générique (à plat)", "Hexagone brume : gabarit des futures cases ; sert aussi à la place de départ.", "Téléphone : icône de case (IconeCase)"),
  ...Object.fromEntries(
    [1, 2, 3, 4, 5, 6].map((n) => [`${DA}de-${n}.svg`, f(`Dé, face ${n}`, `Face ${n} du dé à plat, points nuit.`, "Téléphone (dé), télé (introduction), Compte juste (composant De)")]),
  ),
  ...Object.fromEntries(
    ASTRES.flatMap(([id, nom, couleur]) => [
      [`${DA}pion-${id}.svg`, f(`Pion ${nom}`, `L’astre ${nom}, coloré par la couleur du joueur (currentColor).`, PION_PLAT)],
      [`${DA}pion-${id}-${couleur}.svg`, f(`Pion ${nom}, ${couleur}`, `L’astre ${nom} dans sa couleur par défaut.`, "Copie dans apps/plateau-godot/assets/pictos ; aucune scène Godot ne le charge aujourd’hui")],
    ]),
  ),
};

const ICONES_APP: Record<string, Fiche> = {
  "apps/web/public/icones/apple-touch-icon.png": f("Icône iPhone", "Icône du site posé sur l’écran d’accueil d’un iPhone.", "Écran d’accueil du téléphone"),
  "apps/web/public/icones/icone-192.png": f("Icône d’app 192", "Icône de l’application installée, 192 px.", "Écran d’accueil du téléphone (manifest)"),
  "apps/web/public/icones/icone-512.png": f("Icône d’app 512", "Icône de l’application installée, 512 px.", "Écran d’accueil, écran de lancement (manifest)"),
  "apps/web/public/icones/icone-maskable-512.png": f("Icône masquable 512", "Icône recadrable par Android (forme imposée).", "Écran d’accueil Android (manifest)"),
};

const OBJETS_WEB: Record<string, Fiche> = {
  ...Object.fromEntries(
    Object.entries(OBJET).map(([id, o]) => [
      `apps/web/public/objets/${id}.webp`,
      f(o.nom, `${o.effet} Rendu 256 px du modèle de l’étal.`, "Téléphone (Station, inventaire, choix d’un objet) et télé (écran de jeu), composant ImageObjet"),
    ]),
  ),
  "apps/web/public/objets/paquet.webp": f("Paquet fermé", "Ce qu’un joueur vient d’acheter : l’achat reste secret. Rendu 256 px.", "Aucun écran web ne le charge aujourd’hui ; la télé montre le modèle 3D"),
};

const M = "apps/plateau-godot/assets/modeles/";
const PLATEAU = "Télé : plateau (Godot)";
const POTAGER = "Télé : décor du quartier Potager (Godot)";
const ROULETTE = "Télé : mini-jeu La roulette à tartes (Godot)";
const POMME = "Télé : mini-jeu Tout pour ma pomme (Godot)";
const ETAL = "Télé : étal de la Station (Godot)";
const modele = (id: string, nom: string, role: string, ou: string) => [`${M}${id}.glb`, f(nom, role, ou)] as const;

const MODELES: Record<string, Fiche> = Object.fromEntries([
  modele("arbre", "Arbre", "Arbre rond : tronc fourchu, trois masses de feuillage. 4 m.", "Télé : décor des quartiers (Godot)"),
  modele("arche", "Arche de départ", "Deux pots de terre, une tige géante, bannière « DÉPART ».", "Télé : place de départ du plateau"),
  modele("arrosoir", "Navette du Potager", "Arrosoir volant en tôle émaillée ; le pion se tient dedans.", "Télé : navettes du plateau"),
  modele("blink", "Le Blink (3D)", "L’œil jaune en volume, trois cils, reflet ; il cligne.", "Télé : sur sa case, achat, panneaux"),
  modele("carotte", "Carotte géante", "À moitié sortie de terre, dans sa butte. 2 m.", POTAGER),
  modele("case_bleue", "Case bleue (3D)", "Disque bleu, gain gravé en relief (« +4 », lu dans les réglages).", PLATEAU),
  modele("case_blink", "Case Blink (3D)", "Grand disque jaune à huit rayons, œil ouvert en relief.", PLATEAU),
  modele("case_boutique", "Case Station (3D)", "Carré arrondi, devanture à auvent rayé.", PLATEAU),
  modele("case_cadeau", "Case cadeau (3D)", "Hexagone clair, paquet et son nœud.", PLATEAU),
  modele("case_petite", "Petite case (3D)", "Aspect d’une case encore fermée : disque bleu plus petit et plus clair, « +2 » en relief.", PLATEAU),
  modele("bache", "Bâche", "Toile plissée nouée d’une corde, sur les attractions et boutiques encore fermées (mise aux mesures par Baches).", PLATEAU),
  modele("crane", "Crâne géant", "Crâne de la scène du Chaos, sans sa mâchoire.", "Télé : scène du Chaos (Godot)"),
  modele("crane_machoire", "Mâchoire du crâne géant", "Modèle à part pour qu’elle claque.", "Télé : scène du Chaos (Godot)"),
  modele("case_chaos", "Case Chaos (3D)", "Disque festonné, spirale épaisse.", PLATEAU),
  modele("case_citerne", "Case Citerne (3D)", "Grande goutte d’eau (2,4 m), pièce d’argent au-dessus des vagues.", "Télé : cœur du plateau"),
  modele("case_cueillette", "Case Cueillette (3D)", "Contour de pomme mandarine, pomme nuit et feuille verte.", PLATEAU),
  modele("case_lunette", "Case Lunette (3D)", "Octogone crème, télescope sur pied et son étoile.", PLATEAU),
  modele("case_rouge", "Case rouge (3D)", "Disque rouge, perte gravée en relief (« −2 »).", PLATEAU),
  modele("case_serre", "Case Serre (3D)", "Arche vert pomme, pousse à deux feuilles.", PLATEAU),
  modele("case_vol_blink", "Case Pie (3D)", "Losange violet, masque de voleur : la case où l’on chipe un Blink.", PLATEAU),
  modele("casquette", "Casquette du Capitaine", "Calotte crème, visière bleu nuit, bouton corail.", "Télé : lobby, sur le pion du Capitaine"),
  modele("chou", "Chou géant", "Trois couronnes de feuilles autour d’un cœur.", POTAGER),
  modele("citerne", "La Citerne", "Bassin de pierre, tuyau de cuivre, ardoise qui affiche le pot.", "Télé : attraction au cœur du plateau"),
  modele("citrouille", "Citrouille géante", "Dix côtes, pédoncule tordu, une feuille.", `${POTAGER} et La roulette à tartes`),
  modele("conserve", "Navette du Port spatial", "Boîte de conserve au couvercle enroulé, hélice de hors-bord.", "Télé : navettes du plateau"),
  modele("cristaux", "Cristaux", "Cinq prismes sur un socle de roche.", "Télé : décor de l’Observatoire"),
  modele("cueillette", "La Cueillette", "Pommier clair, échelle, panier ; six pommes posées par Godot.", "Télé : attraction Cueillette"),
  modele("de", "Dé (3D)", "Cube crème aux arêtes rondes, points nuit en creux.", "Télé : lancers de dé"),
  modele("etal", "Étal de la Station", "Le présentoir des neuf objets.", ETAL),
  modele("fleche", "Flèche de route", "Flèche bombée, peinte à la couleur du joueur qui choisit.", "Télé : choix de route aux embranchements"),
  modele("fusee", "Fusée du lobby", "Elle souffle quand la partie peut partir ; ses hublots s’allument.", "Télé : lobby"),
  modele("lobby", "Le lobby", "Îlot, quai à deux étages, tour de lancement, phare, jardin et ciel.", "Télé : lobby"),
  modele("longue_vue", "Navette de l’Observatoire", "Longue-vue de laiton sur trépied, nacelle pour le pion.", "Télé : navettes du plateau"),
  modele("lunette", "Pied de la Lunette", "Estrade nuit semée d’étoiles, trépied, fourche.", "Télé : attraction Lunette"),
  modele("lunette_tube", "Tube de la Lunette", "Télescope trapu, gros verre bleu ; il pivote.", "Télé : attraction Lunette"),
  modele("navet", "Navet géant", "Bulbe crème à épaules lilas, dans sa butte.", POTAGER),
  modele("objet_ancre", "Ancre (objet)", "L’objet Ancre en volume.", ETAL),
  modele("objet_bouclier", "Bouclier (objet)", "L’objet Bouclier en volume.", ETAL),
  modele("objet_cle_navette", "Clé de navette (objet)", "L’objet Clé de navette en volume.", ETAL),
  modele("objet_de_choisi", "Dé choisi (objet)", "L’objet Dé choisi en volume.", ETAL),
  modele("objet_de_double", "Dé double (objet)", "L’objet Dé double en volume.", ETAL),
  modele("objet_demi_tour", "Demi-tour (objet)", "L’objet Demi-tour en volume.", ETAL),
  modele("objet_echangeur", "Échangeur de places (objet)", "L’objet Échangeur en volume.", ETAL),
  modele("objet_graine", "Graine (objet)", "Grosse graine rayée d’où sort une pousse.", "Télé : achat d’une Graine à la Serre"),
  modele("objet_main_baladeuse", "Main baladeuse (objet)", "L’objet Main baladeuse en volume.", ETAL),
  modele("objet_peau_de_banane", "Peau de banane (objet)", "Pelure debout, vert pomme (pas de jaune).", `${ETAL} et piège sur le plateau`),
  modele("paquet", "Paquet fermé (3D)", "Ce qu’un joueur vient d’acheter : la télé ne montre qu’un paquet.", "Télé : Station, événements"),
  modele("parabole", "Parabole", "Coupe inclinée, trois bras, pied tournant. 2,8 m.", "Télé : décor de l’Observatoire"),
  modele("pie", "La Pie", "Bleu nuit et blanc, huppe, longue queue lilas, œil de chapardeuse.", "Télé : attraction Pie, visite du plateau"),
  modele("pie_aile", "Aile de la Pie", "Aile à demi ouverte ; Godot la retourne pour la gauche.", "Télé : attraction Pie"),
  modele("pie_nid", "Nid de la Pie", "Souche fourchue, grand nid de brillants volés.", "Télé : attraction Pie"),
  modele("piece", "Pièce (3D)", "Pièce argentée, bord cranté, étoile à huit rais.", "Télé : gains, pertes, Citerne"),
  ...ASTRES.map(([id, nom]) => modele(`pion_${id}`, `Pion ${nom} (3D)`, `L’astre ${nom} en volume sur un socle, yeux vers la caméra.`, "Télé : plateau, lobby, podium")),
  modele("podium", "Podium", "Trois marches chiffrées sous une arche d’ampoules, une terrasse pour les autres.", "Télé : fin de partie"),
  modele("pomme", "Pomme", "Une pomme de la Cueillette, Ø 0,5 m.", "Télé : attraction Cueillette"),
  modele("pomme_chocolat_1", "Chocolat 1", "Chocolat au coin des lèvres après une première rafle.", POMME),
  modele("pomme_chocolat_2", "Chocolat 2", "Moustache de chocolat d’une deuxième rafle.", POMME),
  modele("pomme_chocolat_3", "Chocolat 3", "Menton de chocolat d’une troisième rafle.", POMME),
  modele("pomme_cloche", "Cloche", "Cloche de cuisine qui cache le choix d’un joueur, poignée à sa couleur.", POMME),
  modele("pomme_coffre", "Coffre", "Coffre ventru sur pattes, inquiet pour son trésor.", POMME),
  modele("pomme_couvercle", "Couvercle du coffre", "Avec la queue et la feuille d’une pomme.", POMME),
  modele("pomme_main", "Main qui rafle", "Gros gant de vaisselle à la couleur du joueur.", POMME),
  modele("pomme_oeil", "Œil du coffre", "Un œil qui suit les mains.", POMME),
  modele("pomme_part", "Partage", "Petite assiette, pièce coupée en deux : sous la cloche de celui qui partage.", POMME),
  modele("pomme_piece", "Pièce en chocolat", "Papier cuivre, une pomme en relief, un coin croqué.", POMME),
  modele("pomme_ressort", "Ressort", "Le ressort qui pousse la main.", POMME),
  modele("pomme_tas_1", "Petit trésor", "Quatre grosses pièces au fond du coffre.", POMME),
  modele("pomme_tas_2", "Beau trésor", "Trésor au ras du coffre.", POMME),
  modele("pomme_tas_3", "Coffre plein", "Le trésor dépasse.", POMME),
  modele("pomme_vereuse", "Pomme véreuse", "Pomme croquée, un ver ravi en sort.", "Télé : attraction Cueillette"),
  modele("pommier", "Pommier", "Tronc penché, couronne ronde, sept pommes.", "Télé : Verger d’astéroïdes, La roulette à tartes"),
  modele("pousse", "Pousse", "Deux feuilles et un bouton à la couleur d’un joueur.", "Télé : pousses plantées sur le plateau"),
  modele("quai", "Quai des navettes", "Plateforme à huit pans, rampe, feu ouvert ou fermé.", "Télé : plateau"),
  modele("rocher", "Rocher", "Rocher rond moussu. 1,2 m.", "Télé : décor des quartiers"),
  modele("roulette_anneau", "Plateau tournant", "Douze parts de deux bleus, index crème.", ROULETTE),
  modele("roulette_boite_confettis", "Boîte à confettis", "Projectile pour rire, couvercle qui saute.", ROULETTE),
  modele("roulette_canon", "Canon à tartes", "Marmite de cuivre qui crache des tartes (rien d’une arme).", ROULETTE),
  modele("roulette_creme_1", "Crème 1", "Bandeau de crème sur le front du pion.", ROULETTE),
  modele("roulette_creme_2", "Crème 2", "Barbe de crème sous les yeux.", ROULETTE),
  modele("roulette_creme_3", "Crème 3", "Tarte restée sur la tête comme un béret.", ROULETTE),
  modele("roulette_double_creme", "Double crème", "Gadget : bombe de chantilly « ×2 ».", ROULETTE),
  modele("roulette_ficelle", "Ficelle", "Gadget : pelote de ficelle de pâtissier.", ROULETTE),
  modele("roulette_gouteur", "Goûteur", "Gadget : cuillère en toque qui avale le prochain projectile.", ROULETTE),
  modele("roulette_guinguette", "Guinguette", "Buvette, lampions, haie et tonneaux autour de la table.", ROULETTE),
  modele("roulette_liens", "Pion ficelé", "Trois tours de ficelle et un nœud.", ROULETTE),
  modele("roulette_loupe", "Loupe", "Gadget : montre le prochain projectile.", ROULETTE),
  modele("roulette_manivelle", "Manivelle", "Charge le canon.", ROULETTE),
  modele("roulette_nappe", "Nappe", "Nappe à carreaux en festons.", ROULETTE),
  modele("roulette_place", "Place d’un joueur", "Assiette à son liseré, fourchette et cuillère.", ROULETTE),
  modele("roulette_serviette", "Serviette", "Gadget : serviette pliée, on regagne une vie.", ROULETTE),
  modele("roulette_socle", "Affût du canon", "Chariot de pâtissier sur deux roulettes à pâte.", ROULETTE),
  modele("roulette_table", "Table ronde", "Pied de pierres, plateau de planches, huit places.", ROULETTE),
  modele("roulette_tarte", "Tarte à la crème", "Croûte cannelée, montagne de crème, cerise.", ROULETTE),
  modele("roulette_yeux", "Yeux du canon", "Yeux et sourcils qui clignent.", ROULETTE),
  modele("semis", "Table de semis", "Trois godets d’où sortent des pousses.", "Télé : attraction Serre"),
  modele("serre", "La Serre", "Serre en berceau, vitres bleu ciel, porte vers la caméra.", "Télé : attraction Serre"),
  modele("station", "La Station", "Étal à auvent rayé, enseigne ronde, caisses.", "Télé : plateau"),
  modele("tournesol", "Grand Tournesol (tige)", "Tige et feuilles, courbée vers l’avant.", "Télé : Clairière"),
  modele("tournesol_tete", "Grand Tournesol (fleur)", "Pétales corail et mandarine, cœur prune.", "Télé : Clairière"),
]);

const MJ = "apps/web/public/mini-jeux/";
const IMAGES_MINI_JEUX: Record<string, Fiche> = {
  [`${MJ}compte-juste/fond.webp`]: f("Bocal, fond", "Fond du bocal de Compte juste.", "Mini-jeu Compte juste"),
  [`${MJ}compte-juste/pieces.webp`]: f("Pièces du bocal", "Les pièces à compter.", "Mini-jeu Compte juste"),
  [`${MJ}roulette-a-tartes/double_creme.webp`]: f("Double crème", "Gadget : la prochaine tarte compte double.", "Mini-jeu La roulette à tartes, téléphone"),
  [`${MJ}roulette-a-tartes/ficelle.webp`]: f("Ficelle", "Gadget : ficeler un autre joueur.", "Mini-jeu La roulette à tartes, téléphone"),
  [`${MJ}roulette-a-tartes/gouteur.webp`]: f("Goûteur", "Gadget : avale le prochain projectile.", "Mini-jeu La roulette à tartes, téléphone"),
  [`${MJ}roulette-a-tartes/loupe.webp`]: f("Loupe", "Gadget : montre le prochain projectile.", "Mini-jeu La roulette à tartes, téléphone"),
  [`${MJ}roulette-a-tartes/serviette.webp`]: f("Serviette", "Gadget : on s’essuie, on regagne une vie.", "Mini-jeu La roulette à tartes, téléphone"),
  ...Object.fromEntries(PAYS.map((p) => [`${MJ}grand-quiz/drapeaux/${p.iso2}.svg`, f(`Drapeau : ${p.nom}`, `Drapeau de ce pays (flag-icons, 4:3), question « Drapeaux ».`, "Mini-jeu Grand quiz : télé et téléphone")])),
  ...Object.fromEntries(IMAGES_MEME.map((i) => [`${MJ}meme-pas-peur/${i.id}.webp`, f(i.id, i.alt, "Mini-jeu Mème pas peur : image de secours (sans Internet)")])),
};

type EntreeSon = { fichier: string; usage?: string; categorie?: string };
const SONS: Record<string, Fiche> = Object.fromEntries(
  Object.entries(manifeste as Record<string, EntreeSon>).map(([id, s]) => [
    `apps/web/public/son/${s.fichier}`,
    f(id, s.usage ?? "", s.categorie ? `Catégorie « ${s.categorie} »` : ""),
  ]),
);

/** Toutes les fiches, par chemin de fichier, nom de jeton ou `icone:<nom>`. */
export const FICHES: Record<string, Fiche> = {
  ...JETONS,
  ...ICONES,
  ...SVG_DA,
  ...ICONES_APP,
  ...OBJETS_WEB,
  ...MODELES,
  ...IMAGES_MINI_JEUX,
  ...SONS,
};

/** Dossiers de tiers : une fiche pour le kit entier (modèles CC0 non modifiés). */
export const FICHES_DOSSIERS: Record<string, Fiche> = {
  "apps/plateau-godot/assets/tiers/kenney/": f(
    "Modèle tiers Kenney",
    "Modèle d’un kit Kenney (licence CC0), non modifié.",
    "Décor du plateau quand un script Godot le pose (chercher son nom dans apps/plateau-godot/scripts)",
  ),
};

export function ficheDe(cle: string): Fiche | null {
  const fiche = FICHES[cle];
  if (fiche?.role) return fiche;
  const dossier = Object.keys(FICHES_DOSSIERS).find((d) => cle.startsWith(d));
  return dossier ? { ...FICHES_DOSSIERS[dossier]!, nom: cle.split("/").pop()!.replace(/\.glb$/, "") } : null;
}
