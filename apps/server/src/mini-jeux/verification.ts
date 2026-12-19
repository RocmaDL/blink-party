// Vérification d’une déclaration de mini-jeu, faite à l’enregistrement (démarrage du serveur) et par le banc de
// conformité. Une déclaration invalide est refusée avec un message clair : mieux vaut un échec au démarrage qu’un
// mini-jeu qui plante au milieu d’une partie.
import { DUREES } from "../moteur/reglages.js";
import { VERSION_CONTRAT, type Besoin, type DeclarationMiniJeu, type ModuleMiniJeu, type Traductions } from "./contrat.js";

export const BESOINS_CONNUS: readonly Besoin[] = ["audioTele", "saisieTexte", "camera", "micro", "capteurs"];

/**
 * Capacités de l’hôte (le site web) : un mini-jeu n’est tirable que si tous ses `besoins` sont dans cette liste.
 * Aujourd’hui le web gère la saisie de texte et le son de la télé ; pas la caméra, le micro ni les capteurs.
 */
export const CAPACITES_HOTE: readonly Besoin[] = ["audioTele", "saisieTexte"];

export const MESSAGE_MAX_OCTETS = 2048;
export const VUE_MAX_OCTETS = 16_384;
export const DEBIT_MAX_MESSAGES_PAR_SECONDE = 10;

export function besoinsCouverts(decl: DeclarationMiniJeu, capacites: readonly Besoin[] = CAPACITES_HOTE): boolean {
  return decl.besoins.every((b) => capacites.includes(b));
}

function entierDans(v: unknown, min: number, max: number): boolean {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}

function texteOk(t: Traductions | undefined): boolean {
  return !!t && typeof t.fr === "string" && t.fr.trim().length > 0;
}

/** Liste des problèmes de la déclaration (vide si elle est valide). */
export function verifierDeclaration(decl: DeclarationMiniJeu): string[] {
  const e: string[] = [];
  if (typeof decl.id !== "string" || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(decl.id) || decl.id.length > 40) {
    e.push("id : identifiant en kebab-case attendu (minuscules, chiffres, tirets, 40 caractères au plus)");
  }
  if (decl.contrat !== undefined && decl.contrat !== VERSION_CONTRAT) e.push(`contrat : seule la version ${VERSION_CONTRAT} existe`);
  if (decl.absent !== undefined && decl.absent !== "dernier" && decl.absent !== "valeur_par_defaut") {
    e.push('absent : "dernier" ou "valeur_par_defaut"');
  }
  for (const [nom, t] of [["nom", decl.nom], ["regleEnUnePhrase", decl.regleEnUnePhrase], ["rappelEnUnePhrase", decl.rappelEnUnePhrase], ["regleDepartage", decl.regleDepartage]] as const) {
    if (!texteOk(t)) e.push(`${nom} : texte français obligatoire`);
  }
  if (!entierDans(decl.joueursMin, 3, 8)) e.push("joueursMin : entier de 3 à 8");
  if (!entierDans(decl.joueursMax, 3, 8)) e.push("joueursMax : entier de 3 à 8");
  if (entierDans(decl.joueursMin, 3, 8) && entierDans(decl.joueursMax, 3, 8) && decl.joueursMin > decl.joueursMax) {
    e.push("joueursMin ne peut pas dépasser joueursMax");
  }
  if (typeof decl.dureeJeuSecondes !== "number" || !(decl.dureeJeuSecondes > 0) || decl.dureeJeuSecondes > 150) {
    e.push("dureeJeuSecondes : nombre de 1 à 150");
  }
  if (typeof decl.dureeMaxSecondes !== "number" || !(decl.dureeMaxSecondes > 0) || decl.dureeMaxSecondes > 240) {
    e.push("dureeMaxSecondes : nombre de 1 à 240");
  } else if (typeof decl.dureeJeuSecondes === "number") {
    const minimum = (DUREES.introMiniJeuMs + DUREES.resultatsMiniJeuMs) / 1000 + decl.dureeJeuSecondes;
    if (decl.dureeMaxSecondes < minimum) {
      e.push(`dureeMaxSecondes : ${decl.dureeMaxSecondes} s est inférieur à intro + jeu + résultats (${minimum} s)`);
    }
  }
  if (typeof decl.retourAutorise !== "boolean") e.push("retourAutorise : booléen obligatoire");
  if (!Array.isArray(decl.besoins) || decl.besoins.some((b) => !BESOINS_CONNUS.includes(b))) {
    e.push(`besoins : liste parmi ${BESOINS_CONNUS.join(", ")}`);
  }
  if (typeof decl.contenuRenouvelable !== "boolean") e.push("contenuRenouvelable : booléen obligatoire");
  return e;
}

/** Construit le registre : refuse une déclaration invalide ou un identifiant en double. */
export function creerRegistre(modules: readonly ModuleMiniJeu[]): ReadonlyMap<string, ModuleMiniJeu> {
  const registre = new Map<string, ModuleMiniJeu>();
  for (const m of modules) {
    const problemes = verifierDeclaration(m.declaration);
    if (problemes.length > 0) {
      throw new Error(`Mini-jeu « ${String(m.declaration?.id)} » refusé à l’enregistrement :\n  - ${problemes.join("\n  - ")}`);
    }
    if (registre.has(m.declaration.id)) throw new Error(`Mini-jeu « ${m.declaration.id} » refusé : identifiant déjà enregistré.`);
    registre.set(m.declaration.id, m);
  }
  return registre;
}
