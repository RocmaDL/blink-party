// Groupes de pays dont les drapeaux se ressemblent : leurres crédibles des questions « Drapeaux » (niveaux moyen et difficile).

export const DRAPEAUX_VOISINS: readonly (readonly string[])[] = [
  ["ro", "td", "ad", "md"], // bleu, jaune, rouge en vertical
  ["fr", "be", "it", "ie", "ci"], // trois bandes verticales
  ["nl", "lu", "ru", "sk", "si", "rs", "hr"], // trois bandes horizontales
  ["dk", "se", "no", "fi", "is"], // croix nordique
  ["au", "nz", "fj", "tv"], // Union Jack et étoiles
  ["us", "lr", "my", "cu"], // bandes et étoile(s) en canton
  ["id", "mc", "pl", "sg"], // rouge et blanc
  ["ae", "kw", "jo", "sd", "ps"], // panarabe avec triangle
  ["eg", "sy", "iq", "ye"], // rouge, blanc, noir
  ["gh", "et", "gn", "ml", "sn", "cm", "bo"], // vert, jaune, rouge
  ["ve", "co", "ec"], // jaune, bleu, rouge
  ["hu", "bg", "ir", "tj"], // rouge, blanc, vert
  ["ar", "uy", "sv", "ni", "hn", "gt"], // bleu ciel et blanc
  ["tr", "tn", "dz", "mr", "pk"], // croissant et étoile
  ["ee", "lt", "lv"], // pays baltes
];

/** Drapeaux identiques ou presque (ou en miroir) : jamais proposés ensemble dans une même question. */
export const DRAPEAUX_JUMEAUX: readonly (readonly [string, string])[] = [
  ["td", "ro"],
  ["id", "mc"],
  ["ie", "ci"],
];

export const drapeauxJumeaux = (a: string, b: string): boolean => DRAPEAUX_JUMEAUX.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
