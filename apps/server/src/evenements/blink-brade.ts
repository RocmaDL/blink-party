import { nPieces, nombre, type ModuleEvenement } from "./contrat.js";

/** Effet lu par `prixBlinkJoueur` : la remise est la même pour tous, quel que soit le nombre de Blinks. */
export const blinkBrade: ModuleEvenement = {
  id: "blink_brade",
  nom: "Blink en promotion",
  dureeTours: 1,
  aideBlink: true,
  preparer: (ctx) => ({ cases: [ctx.api.caseBlink], valeur: nombre(ctx.params, "remise") }),
  texte: (ctx) => `Pendant ce tour, le Blink coûte ${nPieces(nombre(ctx.params, "remise"))} de moins pour tout le monde.`,
  rappel: (ctx) => `${nPieces(nombre(ctx.params, "remise"))} de moins`,
};
