import type { ModuleBonus } from "./contrat.js";

export const tirelire: ModuleBonus = {
  id: "tirelire",
  libelle: "Tirelire",
  statistique: "Pièces en poche à la fin",
  valeur: (j) => j.pieces,
  eligible: (j) => j.pieces >= 10,
};
