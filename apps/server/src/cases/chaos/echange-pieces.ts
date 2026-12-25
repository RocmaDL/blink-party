import { nombre, type ModuleChaos } from "./contrat.js";

export const echangePieces: ModuleChaos = {
  id: "echange_pieces",
  nom: "Échange de pièces",
  bon: false,
  gros: true,
  dureeSceneSecondes: 8,
  resoudre({ api, joueur, params }) {
    const autres = api.actifs().filter((j) => j.id !== joueur.id);
    if (autres.length === 0) return `${joueur.pseudo} n’a personne avec qui échanger.`;
    const autre = api.rng.choisir(autres);
    const plafond = nombre(params, "plafond");
    const delta = Math.max(-plafond, Math.min(plafond, autre.pieces - joueur.pieces));
    if (delta > 0) api.transfererPieces(autre.id, joueur.id, delta, "échange de pièces");
    else if (delta < 0) api.transfererPieces(joueur.id, autre.id, -delta, "échange de pièces");
    api.scene("echange_pieces", 8000, { joueurId: joueur.id, autreId: autre.id, delta });
    return `${joueur.pseudo} et ${autre.pseudo} échangent leurs pièces, ${plafond} au plus.`;
  },
};
