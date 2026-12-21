// Schémas minimaux des messages et des vues d’un mini-jeu : objets, chaînes bornées, nombres bornés, énumérations,
// tableaux bornés. Volontairement petit, sans dépendance : le cœur valide avec lui AVANT d’appeler `recevoir`
// et avant d’envoyer une vue. Un schéma est une valeur JSON simple, construite avec `S` (voir README.md).

export type Schema =
  | { type: "tout" }
  | { type: "nul" }
  | { type: "booleen" }
  | { type: "chaine"; min?: number; max: number }
  | { type: "nombre"; min: number; max: number; entier?: boolean }
  | { type: "enum"; valeurs: readonly (string | number | boolean)[] }
  | { type: "tableau"; items: Schema; max: number }
  | { type: "objet"; champs: Readonly<Record<string, Schema>>; facultatifs?: readonly string[]; libre?: boolean }
  | { type: "ou"; choix: readonly Schema[] };

/** Fabriques de schémas : `S.objet({ valeur: S.entier(0, 999) })`. */
export const S = {
  tout: (): Schema => ({ type: "tout" }),
  nul: (): Schema => ({ type: "nul" }),
  booleen: (): Schema => ({ type: "booleen" }),
  chaine: (max: number, min = 0): Schema => ({ type: "chaine", min, max }),
  nombre: (min: number, max: number): Schema => ({ type: "nombre", min, max }),
  entier: (min: number, max: number): Schema => ({ type: "nombre", min, max, entier: true }),
  enum: (...valeurs: (string | number | boolean)[]): Schema => ({ type: "enum", valeurs }),
  tableau: (items: Schema, max: number): Schema => ({ type: "tableau", items, max }),
  /** `facultatifs` : champs pouvant manquer ou valoir `undefined`. `libre` : accepte des champs en plus. */
  objet: (champs: Record<string, Schema>, options: { facultatifs?: string[]; libre?: boolean } = {}): Schema => ({
    type: "objet",
    champs,
    ...(options.facultatifs ? { facultatifs: options.facultatifs } : {}),
    ...(options.libre ? { libre: true } : {}),
  }),
  ou: (...choix: Schema[]): Schema => ({ type: "ou", choix }),
};

const PROFONDEUR_MAX = 16;

/** Renvoie `null` si la valeur est conforme, sinon la raison (en français, avec le chemin du champ). */
export function validerSchema(schema: Schema, valeur: unknown, chemin = "message", profondeur = 0): string | null {
  if (profondeur > PROFONDEUR_MAX) return `${chemin} : trop imbriqué`;
  switch (schema.type) {
    case "tout":
      return null;
    case "nul":
      return valeur === null ? null : `${chemin} : doit être nul`;
    case "booleen":
      return typeof valeur === "boolean" ? null : `${chemin} : doit être un booléen`;
    case "chaine":
      if (typeof valeur !== "string") return `${chemin} : doit être une chaîne`;
      if (valeur.length > schema.max) return `${chemin} : trop long (${schema.max} caractères au plus)`;
      if (valeur.length < (schema.min ?? 0)) return `${chemin} : trop court`;
      return null;
    case "nombre":
      if (typeof valeur !== "number" || !Number.isFinite(valeur)) return `${chemin} : doit être un nombre fini`;
      if (schema.entier && !Number.isInteger(valeur)) return `${chemin} : doit être un entier`;
      if (valeur < schema.min || valeur > schema.max) return `${chemin} : hors de [${schema.min}, ${schema.max}]`;
      return null;
    case "enum":
      return schema.valeurs.includes(valeur as string | number | boolean) ? null : `${chemin} : valeur non autorisée`;
    case "tableau": {
      if (!Array.isArray(valeur)) return `${chemin} : doit être un tableau`;
      if (valeur.length > schema.max) return `${chemin} : trop d’éléments (${schema.max} au plus)`;
      for (let i = 0; i < valeur.length; i++) {
        const e = validerSchema(schema.items, valeur[i], `${chemin}[${i}]`, profondeur + 1);
        if (e) return e;
      }
      return null;
    }
    case "objet": {
      if (typeof valeur !== "object" || valeur === null || Array.isArray(valeur)) return `${chemin} : doit être un objet`;
      const objet = valeur as Record<string, unknown>;
      for (const [nom, sous] of Object.entries(schema.champs)) {
        const present = Object.prototype.hasOwnProperty.call(objet, nom) && objet[nom] !== undefined;
        if (!present) {
          if (schema.facultatifs?.includes(nom)) continue;
          return `${chemin}.${nom} : champ manquant`;
        }
        const e = validerSchema(sous, objet[nom], `${chemin}.${nom}`, profondeur + 1);
        if (e) return e;
      }
      if (!schema.libre) {
        for (const nom of Object.keys(objet)) {
          if (!Object.prototype.hasOwnProperty.call(schema.champs, nom)) return `${chemin}.${nom} : champ inconnu`;
        }
      }
      return null;
    }
    case "ou": {
      const raisons: string[] = [];
      for (const c of schema.choix) {
        const e = validerSchema(c, valeur, chemin, profondeur + 1);
        if (e === null) return null;
        raisons.push(e);
      }
      return raisons[0] ?? `${chemin} : aucun choix possible`;
    }
  }
}

/** Taille en octets de la valeur sérialisée en JSON, ou `null` si elle n’est pas sérialisable. */
export function tailleJson(valeur: unknown): number | null {
  try {
    const t = JSON.stringify(valeur);
    // TextEncoder plutôt que Buffer : ce fichier est aussi chargé dans le navigateur (hôte de développement).
    return t === undefined ? null : new TextEncoder().encode(t).length;
  } catch {
    return null;
  }
}
