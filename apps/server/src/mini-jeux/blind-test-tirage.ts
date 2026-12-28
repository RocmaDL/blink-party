// Blind test : choix des morceaux d’une partie. La catégorie change à chaque extrait et ne revient jamais dans la partie :
// cinq écrans (film, série, dessin animé…) glissés entre sept chansons de cinq décennies, du rap et de la dance. Les
// premiers extraits sont les plus connus ; la suite n’est qu’à peine plus dure. D’un tour à l’autre de la soirée, un même
// morceau ne revient pas tant que sa catégorie n’est pas épuisée.
import { CATEGORIES_BLIND_TEST, MORCEAUX_BLIND_TEST, type IdCategorieBlindTest, type MorceauBlindTest } from "./blind-test-catalogues/index.js";
import type { AleaMiniJeu, ContexteMiniJeu } from "./contrat.js";
import { Alea, deriverGraine } from "../moteur/alea.js";

type ContexteTirage = Pick<ContexteMiniJeu, "alea" | "manches" | "numeroTour" | "entrainement" | "dejaJoue" | "graineSoiree">;

/** Extraits du début : seulement des morceaux de niveau 1. La suite pioche dans toute la catégorie. */
const FACILES = 5;
/** Places des écrans parmi douze extraits : jamais deux de suite, et le premier extrait est une chanson. */
const PLACES_ECRAN = new Set([1, 3, 6, 8, 10]);
/** Toujours là : presque toute la table les reconnaît. Deux des trois autres écrans complètent la partie. */
const ECRANS_FIXES: readonly IdCategorieBlindTest[] = ["film", "dessin-anime", "serie"];
const ECRANS_AU_CHOIX: readonly IdCategorieBlindTest[] = ["anime", "emission", "jeu-video"];
const DECENNIES = ["60-70", "80", "90", "2000", "2010", "2020"] as const;

/** Réservés à l’entraînement : que toute la table connaît, et jamais dans le vrai jeu. */
export const ENTRAINEMENT: readonly string[] = ["Billie Jean", "Alors on danse", "Les Champs-Élysées", "We Will Rock You"];

/** Mélange de Fisher-Yates sur une copie. */
export function melanger<T>(liste: readonly T[], alea: Pick<AleaMiniJeu, "entier">): T[] {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = alea.entier(0, i);
    [copie[i], copie[j]] = [copie[j] as T, copie[i] as T];
  }
  return copie;
}

/** Les catégories de la partie, dans l’ordre : toutes différentes. */
export function tirerCategories(alea: AleaMiniJeu, manches: number): IdCategorieBlindTest[] {
  const ecrans = melanger([...ECRANS_FIXES, ...melanger(ECRANS_AU_CHOIX, alea).slice(0, 2)], alea);
  // Trois décennies de chanson française, deux autres de tubes internationaux : cinq époques différentes.
  const decennies = melanger(DECENNIES, alea);
  const chansons = melanger<IdCategorieBlindTest>([...decennies.slice(0, 3).map((d) => `fr-${d}` as const), ...decennies.slice(3, 5).map((d) => `int-${d}` as const), "rap", "dance"], alea);
  const ordre: IdCategorieBlindTest[] = [];
  for (let i = 0; i < manches; i++) {
    const suivante = PLACES_ECRAN.has(i) ? (ecrans.shift() ?? chansons.shift()) : (chansons.shift() ?? ecrans.shift());
    if (suivante) ordre.push(suivante);
  }
  return ordre;
}

const reserve = (m: MorceauBlindTest): boolean => m.oeuvre === undefined && ENTRAINEMENT.includes(m.titre);

/** Les morceaux de la partie, dans l’ordre des extraits. */
export function tirerMorceaux(ctx: ContexteTirage, morceaux: readonly MorceauBlindTest[] = MORCEAUX_BLIND_TEST): MorceauBlindTest[] {
  const soiree = ctx.graineSoiree ?? ctx.alea.entier(0, 2 ** 31 - 1);
  if (ctx.entrainement) return melanger(morceaux.filter(reserve), ctx.alea).slice(0, 1);
  return tirerCategories(ctx.alea, ctx.manches).flatMap((categorie, i) => {
    const rang = Object.keys(CATEGORIES_BLIND_TEST).indexOf(categorie);
    const permis = morceaux.filter((m) => m.categorie === categorie && !reserve(m));
    const durs = permis.filter((m) => m.niveau === 2);
    // Chaque morceau a la même chance de sortir dans la suite de la partie, quel que soit son niveau.
    const niveau = i >= FACILES && ctx.alea.suivant() * permis.length < durs.length ? 2 : 1;
    // Deux piles par catégorie, dans le même ordre toute la soirée : la première partie prend la carte du dessus, les suivantes
    // piochent dessous. Le même morceau ne revient donc pas.
    const pile = melanger(permis.filter((m) => m.niveau === niveau), new Alea(deriverGraine(soiree, rang * 2 + niveau)));
    const place = ctx.dejaJoue && pile.length > 1 ? 1 + (ctx.numeroTour % (pile.length - 1)) : 0;
    const choisi = pile[place];
    return choisi ? [choisi] : [];
  });
}
