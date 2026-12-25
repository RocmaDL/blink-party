// Le dictionnaire de « Ça va sauter » : plus de 400 000 mots en A-Z, hors ligne. Code pur, chargé tel quel dans le
// navigateur par la page « jouer seul » : ni lecture de fichier, ni module Node. Voir LISEZMOI.md pour la source.
import { SAUTER_MOT_MAX } from "@blink/shared";
import { MOTS_COURANTS } from "./courants.js";
import { LETTRES } from "./lettres.js";
import { MOTS_COMPRESSES, REGLES } from "./mots.js";

export { LETTRES };

const PREMIER_SIGNE = 0x100;
const MINUSCULE_A = 97;
const RETOUR = 10;

/** Tous les mots, dans l’ordre alphabétique, chacun entre deux retours à la ligne. Une seule chaîne, pas un `Set`. */
let mots: string | null = null;

function decompresser(): string {
  // Chaque règle ne se sert que des précédentes : une seule passe suffit.
  const valeurs: string[] = [];
  const valeur = (c: string): string => (c.charCodeAt(0) < PREMIER_SIGNE ? c : (valeurs[c.charCodeAt(0) - PREMIER_SIGNE] as string));
  for (let i = 0; i < REGLES.length; i += 2) valeurs.push(valeur(REGLES[i] as string) + valeur(REGLES[i + 1] as string));
  const texte = Array.from(MOTS_COMPRESSES, valeur).join("");
  const sortie: string[] = [""];
  let avant = "";
  for (let i = 0; i < texte.length; ) {
    // Une minuscule dit combien de lettres ôter au mot précédent ; les majuscules qui suivent s’ajoutent.
    const oter = texte.charCodeAt(i) - MINUSCULE_A;
    let fin = i + 1;
    while (fin < texte.length && texte.charCodeAt(fin) < MINUSCULE_A) fin++;
    avant = avant.slice(0, avant.length - oter) + texte.slice(i + 1, fin);
    sortie.push(avant);
    i = fin;
  }
  sortie.push("");
  return sortie.join("\n");
}

/** Ce mot (A-Z) est-il au dictionnaire ? Le premier appel décompresse la liste, une fois pour toutes. */
export function existe(mot: string): boolean {
  if (mot.length === 0 || mot.length > SAUTER_MOT_MAX) return false;
  mots ??= decompresser();
  let bas = 0;
  let haut = mots.length - 1;
  while (bas < haut) {
    const milieu = (bas + haut) >> 1;
    const debut = mots.lastIndexOf("\n", milieu) + 1;
    const fin = mots.indexOf("\n", debut);
    if (fin < 0) return false;
    const trouve = mots.slice(debut, fin);
    if (trouve === mot) return true;
    if (trouve < mot) bas = fin + 1;
    else haut = debut - 1;
    if (mots.charCodeAt(bas) === RETOUR && bas === haut) return false;
  }
  return false;
}

/** Un mot du dictionnaire qui contient ces lettres et n’est pas dans `sauf`, cherché à partir d’un endroit donné (0 à 1). */
export function motAvec(lettres: string, sauf: ReadonlySet<string>, depuis: number): string | null {
  mots ??= decompresser();
  const depart = Math.floor(depuis * mots.length);
  for (const [debut, limite] of [[depart, mots.length], [0, depart]] as const) {
    for (let i = mots.indexOf(lettres, debut); i >= 0 && i < limite; ) {
      const fin = mots.indexOf("\n", i);
      const mot = mots.slice(mots.lastIndexOf("\n", i) + 1, fin);
      if (!sauf.has(mot)) return mot;
      i = mots.indexOf(lettres, fin);
    }
  }
  return null;
}

/** Prépare le dictionnaire avant le premier mot d’une partie. */
export function chargerDictionnaire(): void {
  mots ??= decompresser();
}

/** Majuscules sans accent ni trait d’union : « Œuf » devient « OEUF ». */
export const enCapitales = (mot: string): string =>
  mot.toLowerCase().replaceAll("œ", "oe").replaceAll("æ", "ae").normalize("NFD").replace(/[^a-z]/g, "").toUpperCase();

const COURANTS: readonly string[] = [...new Set(MOTS_COURANTS.trim().split(/\s+/).map(enCapitales))];

const parLettres = new Map<string, readonly string[]>();

/** Les mots courants qui contiennent ces lettres, à la suite et dans cet ordre. */
export function courantsAvec(lettres: string): readonly string[] {
  let liste = parLettres.get(lettres);
  if (!liste) parLettres.set(lettres, (liste = COURANTS.filter((m) => m.includes(lettres))));
  return liste;
}
