// Les phrases du blind test : ce que l’écran dit d’un extrait, d’une réponse, d’un joueur.
import type { CategorieBlindTest, TourBlindTest, TrouveBlindTest, VueTelephoneBlindTest } from "@blink/shared";
import { nombre } from "../../lib/format";

type VueSaisie = Extract<VueTelephoneBlindTest, { etape: "saisie" }>;

/** « Extrait 3 sur 12 ». */
export const nomExtrait = (v: TourBlindTest): string => (v.entrainement ? "Un extrait pour s’exercer" : `Extrait\u00a0${v.manche} sur\u00a0${v.manches}`);

/** « Années 80, chanson française ». */
export const nomCategorie = (c: CategorieBlindTest): string => (c.precision ? `${c.nom}, ${c.precision.charAt(0).toLowerCase()}${c.precision.slice(1)}` : c.nom);

/** « Le titre et l’artiste » : ce qu’on demande, sans le verbe, qui tutoie. La télé parle à toute la table. */
export const ceQuonCherche = ({ demande }: Pick<CategorieBlindTest, "demande">): string => {
  const quoi = demande.replace(/^Écris /, "").replace(/\.$/, "");
  return quoi.charAt(0).toUpperCase() + quoi.slice(1);
};

/** Ce qu’un joueur a trouvé, en un mot ou deux (la couleur ne porte jamais seule l’information). */
export function resumeTrouve({ principal, second }: TrouveBlindTest, ecran: boolean): string {
  if (ecran) return principal ? (second ? "trouvé, bonus" : "trouvé") : second ? "bonus" : "raté";
  if (principal && second) return "tout trouvé";
  return principal ? "titre" : second ? "artiste" : "raté";
}

export interface Retour {
  variante: "succes" | "info" | "erreur";
  texte: string;
}

/** Une réponse citée au téléphone : au-delà, le message passerait à trois lignes et pousserait le champ. */
const CITATION_MAX = 24;
const citer = (texte: string): string => (texte.length > CITATION_MAX ? `${texte.slice(0, CITATION_MAX - 1).trimEnd()}…` : texte);

/** Retour du serveur sur la dernière réponse tapée. */
export function retourEssai(v: Pick<VueSaisie, "dernier" | "cases" | "categorie">): Retour | null {
  const { dernier, cases, categorie } = v;
  if (!dernier) return null;
  const points = (cle: "principal" | "second") => nombre(cases.find((c) => c.cle === cle)?.points ?? 0);
  const [titre, artiste] = [dernier.trouve.includes("principal"), dernier.trouve.includes("second")];
  if (titre && artiste) {
    const total = cases.reduce((s, c) => s + c.points, 0);
    return { variante: "succes", texte: `${categorie.ecran ? "Trouvé, avec le bonus" : "Titre et artiste"}\u00a0! +${nombre(total)}` };
  }
  if (titre) {
    if (categorie.ecran) return { variante: "succes", texte: `C’est ça\u00a0! +${points("principal")}` };
    return { variante: "succes", texte: `C’est le titre\u00a0! +${points("principal")}${dernier.presque ? ". Et presque l’artiste." : ""}` };
  }
  if (artiste) {
    if (categorie.ecran) return { variante: "succes", texte: `Bonus\u00a0! +${points("second")}` };
    return { variante: "succes", texte: `C’est l’artiste\u00a0! +${points("second")}${dernier.presque ? ". Et presque le titre." : ""}` };
  }
  if (dernier.presque) {
    const quoi = categorie.ecran ? (dernier.presque === "principal" ? "Le nom" : "Le bonus") : dernier.presque === "principal" ? "Le titre" : "L’artiste";
    return { variante: "info", texte: `Presque\u00a0! ${quoi} n’est pas loin.` };
  }
  return { variante: "erreur", texte: `«\u00a0${citer(dernier.texte)}\u00a0»\u00a0: non, essaie encore.` };
}
