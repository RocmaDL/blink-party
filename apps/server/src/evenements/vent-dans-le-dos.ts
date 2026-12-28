import { liste, nombre, type ModuleEvenement } from "./contrat.js";

/** Un second dé pour les derniers, lu par `lancerDeTour`. Pas tiré si personne n’est distancé. */
export const ventDansLeDos: ModuleEvenement = {
  id: "vent_dans_le_dos",
  nom: "Vent dans le dos",
  dureeTours: 1,
  preparer(ctx) {
    const classement = ctx.api.classement();
    const premier = classement[0];
    const dernier = classement[classement.length - 1];
    if (!ctx.aidePermise || !premier || !dernier || premier === dernier) return null;
    const distance = premier.blinks > dernier.blinks || premier.pieces - dernier.pieces >= nombre(ctx.params, "ecart_pieces_min");
    if (!distance) return null;
    const combien = Math.max(1, Math.floor(classement.length * nombre(ctx.params, "part_des_joueurs")));
    return { joueurs: classement.slice(-combien).map((j) => j.id) };
  },
  texte(ctx, c) {
    const noms = (c.joueurs ?? []).map((id) => ctx.api.joueur(id).pseudo);
    return `${liste(noms)} ${noms.length > 1 ? "lancent" : "lance"} deux dés pendant ce tour.`;
  },
  rappel: () => "deux dés pour les derniers",
};
