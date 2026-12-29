import type { IdCase } from "@blink/shared";
import { nPieces } from "../../attractions/contrat.js";
import type { GraphePlateau } from "../../moteur/plateau.js";
import { nombre, type ContexteChaos, type ModuleChaos } from "./contrat.js";

/** Cases à `n` pas ou moins devant `depuis`, à pied : une navette n’amène pas le souffle à l’autre bout du plateau. */
function devant(graphe: GraphePlateau, depuis: IdCase, n: number): Set<IdCase> {
  const vues = new Set([depuis]);
  let front = [depuis];
  for (let k = 0; k < n; k++) {
    front = front.flatMap((c) => (graphe.suivants.get(c) ?? []).filter((a) => a.navette === null).map((a) => a.vers)).filter((c) => !vues.has(c) && vues.add(c));
  }
  return vues;
}

/** Le joueur et ceux qui sont près de lui sur le chemin, devant ou derrière, avec ce que chacun perd vraiment. */
function touches({ api, joueur, params }: ContexteChaos): { id: string; perte: number }[] {
  const { position } = joueur;
  const portee = nombre(params, "cases");
  const zone = position ? devant(api.plateau, position, portee) : new Set<IdCase>();
  return api
    .actifs()
    .filter((j) => j.id === joueur.id || (position && j.position && (zone.has(j.position) || devant(api.plateau, j.position, portee).has(position))))
    .map((j) => ({ id: j.id, perte: Math.min(j.pieces, nombre(params, "pieces")) }))
    .filter((x) => x.perte > 0);
}

export const bombe: ModuleChaos = {
  id: "bombe",
  nom: "Bombe",
  bon: false,
  possible: (ctx) => touches(ctx).length > 0,
  preparer(ctx) {
    const { api, joueur } = ctx;
    const victimes = touches(ctx);
    const total = victimes.reduce((t, x) => t + x.perte, 0);
    const n = victimes.length;
    return {
      description: `La bombe de ${joueur.pseudo} explose\u00a0: ${n}\u00a0joueur${n > 1 ? "s perdent" : " perd"} ${nPieces(total)}${n > 1 ? " en tout" : ""}.`,
      appliquer: () => api.perdreEnsemble(() => victimes.forEach((x) => api.perdrePieces(x.id, x.perte, "bombe"))),
    };
  },
};
