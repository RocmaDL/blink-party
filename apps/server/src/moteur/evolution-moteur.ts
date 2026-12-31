// Le plateau évolue (@blink/shared, evolution.ts ; docs/superpowers/specs/2026-12-28-retours-soiree.md, §2) : ce qui est ouvert
// à ce tour, et l’annonce des nouveautés. Tout le moteur demande ici ce que vaut une case (`typeCase`), jamais au graphe : une
// case fermée est une petite case, elle rapporte deux pièces et ne fait rien d’autre.
import { nouveauteActive, nouveautesDuTour, nouveautesOuvertes, ouvertureDe, typeVisible, type IdCase, type IdNouveaute, type TypeCase } from "@blink/shared";
import { dureeRepliqueMs, noterPassage } from "./notions.js";
import type { Partie } from "./partie.js";

/** Nouveautés ouvertes à ce tour ; undefined : le plateau n’évolue pas, tout est ouvert. */
export function ouvertes(p: Partie): IdNouveaute[] | undefined {
  return p.reglages.evolution.actif ? nouveautesOuvertes(p.s.tour, p.s.toursTotal, p.graphe.plateau) : undefined;
}

/** Cette nouveauté compte-t-elle déjà ? Oui aussi si le plateau n’en fait pas un palier. Qu’il ait la mécanique se demande à part. */
export function estOuverte(p: Partie, id: IdNouveaute): boolean {
  return nouveauteActive(id, ouvertes(p), p.graphe.plateau);
}

/** Ce que la case fait en ce moment : son type, ou `petite` tant qu’elle est fermée. */
export function typeCase(p: Partie, caseId: IdCase): TypeCase {
  return typeVisible(p.graphe.type(caseId), ouvertes(p), p.graphe.plateau);
}

interface TexteNouveaute {
  titre: string;
  texte: string;
  /** Astuces que cette annonce a déjà dites : il ne leur reste que leur rappel. */
  notions: string[];
}

/** À lire d’un coup d’œil pendant que la voix parle (`nouveaute.<id>`, un peu plus bavarde). Sans voix, ce texte dit tout. */
const TEXTES: Record<IdNouveaute, TexteNouveaute> = {
  rouges: { titre: "Les cases rouges", texte: "Elles te prennent des pièces.", notions: [] },
  paris: { titre: "Les paris", texte: "Devine le dé des autres sur ton téléphone.", notions: ["paris"] },
  navettes: { titre: "Les navettes", texte: "Un raccourci pour changer de quartier.", notions: ["navette"] },
  boutique: { titre: "La boutique", texte: "Achète des objets, et joue-les avant ton dé.", notions: ["station", "objets"] },
  jardin: { titre: "La Cueillette", texte: "Cueille des pommes au Verger. Et paie le Grand Tournesol pour changer de route.", notions: [] },
  chaos: { titre: "Les cases Chaos", texte: "Personne ne sait ce qui va tomber.", notions: ["chaos"] },
  attractions: { titre: "De nouveaux lieux", texte: "Un par quartier. Et sur une case occupée, c’est le duel.", notions: ["duel"] },
  pie: { titre: "La Pie", texte: "Elle chipe des pièces pour toi. Et sur une case occupée, c’est le duel.", notions: ["duel"] },
  final: { titre: "La nuit tombe", texte: "Tout compte double. La boutique sort ses meilleurs objets.", notions: ["crepuscule"] },
};

/** Silence laissé après la voix : la caméra finit sa promenade. */
const APRES_VOIX_MS = 1500;

/** Cases qui changent de visage quand cette nouveauté s’ouvre (les quais, pour les navettes). */
function casesDe(p: Partie, id: IdNouveaute): IdCase[] {
  if (id === "navettes") return [...new Set(p.graphe.plateau.liens.flatMap((l) => (l.navette === undefined ? [] : [l.de, l.vers])))];
  return p.graphe.ids.filter((c) => ouvertureDe(p.graphe.type(c), p.graphe.plateau) === id);
}

/** Une nouveauté coupée par les réglages (paris, attractions) ne s’annonce pas. */
function annoncable(p: Partie, id: IdNouveaute): boolean {
  if (id === "paris") return p.reglages.paris.actif;
  return !["attractions", "jardin", "pie"].includes(id) || p.reglages.attractions.actif;
}

/** Nouveautés qui s’ouvrent à ce tour, dans l’ordre où on les annonce. */
export function nouveautesAAnnoncer(p: Partie): IdNouveaute[] {
  return p.reglages.evolution.actif ? nouveautesDuTour(p.s.tour, p.s.toursTotal, p.graphe.plateau).filter((id) => annoncable(p, id)) : [];
}

/** Émet un événement `nouveaute` par nouveauté du tour ; renvoie le temps (ms) qu’ils prennent à la télé, l’un après l’autre. */
export function annoncerNouveautes(p: Partie): number {
  let total = 0;
  for (const id of nouveautesAAnnoncer(p)) {
    const { titre, texte, notions } = TEXTES[id];
    const dureeMs = dureeRepliqueMs(`nouveaute.${id}`, `${titre} ${texte}`, APRES_VOIX_MS);
    p.evenement({ type: "nouveaute", nouveaute: id, titre, texte, cases: casesDe(p, id), dureeMs });
    for (const n of notions) noterPassage(p, n);
    total += dureeMs;
  }
  return total;
}
