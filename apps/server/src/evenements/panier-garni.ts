import { nPieces, nombre, type ModuleEvenement } from "./contrat.js";

export const panierGarni: ModuleEvenement = {
  id: "panier_garni",
  nom: "Panier garni",
  dureeTours: 0,
  preparer: (ctx) => ({ joueurs: ctx.api.actifs().map((j) => j.id) }),
  texte: (ctx) => `Chaque joueur reçoit un objet. Trois objets en main : ${nPieces(nombre(ctx.params, "pieces_si_plein"))} à la place.`,
  rappel: () => "un objet pour chacun",
  appliquer({ api, params }) {
    for (const j of api.actifs()) {
      if (api.donnerObjetGratuit(j.id, "evenement") === null) api.gagnerPieces(j.id, nombre(params, "pieces_si_plein"), "panier garni");
    }
  },
};
