import { dureeMs } from "@blink/shared";
import { nPieces, option, type ContexteAttraction, type ModuleAttraction } from "./contrat.js";

/** Le panier de la halte en cours ; vide avant la première pomme. */
const panierDe = ({ halte }: ContexteAttraction): { panier: number; cueillies: number } => ({ panier: halte?.panier ?? 0, cueillies: halte?.cueillies ?? 0 });

/**
 * La Cueillette (Verger) : une pomme de l’arbre est véreuse. Chaque bonne pomme remplit le panier ; la véreuse le vide et
 * finit la halte. On s’arrête quand on veut ; quand il ne reste que la véreuse, le panier est gardé d’office.
 */
export const cueillette: ModuleAttraction = {
  id: "cueillette",
  typeCase: "cueillette",
  nom: "La Cueillette",
  consigne: ({ reglages }) => `${reglages.cueillette.pommes}\u00a0pommes, dont une véreuse`,
  reflexionMs: dureeMs("cueillette_max"),
  options(ctx) {
    const { panier } = panierDe(ctx);
    const cueillir = option({ id: "cueillir", libelle: panier > 0 ? "Encore une" : "Cueillir une pomme", detail: `${nPieces(ctx.reglages.cueillette.par_pomme)} de plus` });
    return panier > 0 ? [cueillir, option({ id: "garder", libelle: "Je garde", detail: nPieces(panier) })] : [cueillir];
  },
  choisir(ctx, choix) {
    const { api, reglages, joueur, halte } = ctx;
    if (!halte) return { dureeMs: 0 };
    const { panier, cueillies } = panierDe(ctx);
    const garder = (total: number, pommes: number): void => {
      api.evenement({ type: "cueillette", joueurId: joueur.id, temps: "fin", bonne: true, panier: total, cueillies: pommes });
      api.gagnerPieces(joueur.id, total, "Cueillette");
    };
    if (choix.id === "garder") {
      garder(panier, cueillies);
      return { dureeMs: dureeMs("cueillette_fin") };
    }
    // Tirer la véreuse parmi les pommes qui restent revient à la cacher d’avance dans l’arbre.
    const bonne = api.rng.entier(1, reglages.cueillette.pommes - cueillies) > 1;
    halte.panier = bonne ? panier + reglages.cueillette.par_pomme : 0;
    halte.cueillies = bonne ? cueillies + 1 : cueillies;
    api.evenement({ type: "cueillette", joueurId: joueur.id, temps: "pomme", bonne, panier: halte.panier, cueillies: halte.cueillies });
    if (bonne && halte.cueillies < reglages.cueillette.pommes - 1) return { dureeMs: dureeMs("cueillette_pomme"), encore: true };
    if (bonne) garder(halte.panier, halte.cueillies);
    else api.evenement({ type: "cueillette", joueurId: joueur.id, temps: "fin", bonne: false, panier: 0, cueillies: halte.cueillies });
    return { dureeMs: dureeMs("cueillette_pomme") + dureeMs("cueillette_fin") };
  },
  parDefaut: (ctx) => (panierDe(ctx).panier > 0 ? "garder" : null),
  bot(ctx, _options, alea) {
    // Continuer rapporte encore, en moyenne, jusqu’à la troisième pomme : les bots s’arrêtent autour de là.
    const envie = [1, 1, 0.75, 0.3, 0.1][panierDe(ctx).cueillies] ?? 0;
    return alea.suivant() < envie ? "cueillir" : "garder";
  },
};
