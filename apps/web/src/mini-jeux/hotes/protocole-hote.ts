// Protocole `blink-hote/1` entre l’hôte de rendu (le site) et un mini-jeu embarqué dans une iframe (HTML, canvas,
// export Godot). Module pur, sans dépendance : testé par `protocole-hote.test.ts`, documenté dans
// docs/mini-jeux/protocole-blink-hote.md.
//
// Tout passe par un `MessageChannel` : le port du jeu est transféré dans le message `init`, seul message qui part par
// `window.postMessage` (origine « * » obligatoire : l’iframe sandbox n’a pas d’origine). Après `init`, le jeu ne parle
// plus qu’à travers ce port, donc aucune autre fenêtre ne peut s’intercaler.

export const PROTOCOLE = "blink-hote/1";

/** Taille maximale (octets, JSON) d’un message `envoyer` : la même limite que le serveur (2 Ko). */
export const MESSAGE_MAX_OCTETS = 2048;
/** Taille maximale d’une enveloppe jeu → hôte, `envoyer` compris. */
export const ENVELOPPE_MAX_OCTETS = 4096;
/** Débit maximal de messages `envoyer` (la même limite que le serveur : 10 par seconde). */
export const DEBIT_MAX_PAR_SECONDE = 10;
/** Délai maximal entre le chargement de l’iframe et `pret` avant l’écran de repli. */
export const DELAI_PRET_MS = 10_000;
/** Longueur maximale du texte d’une erreur remontée par le jeu. */
export const TEXTE_ERREUR_MAX = 200;

export type Surface = "tele" | "telephone";

/** Messages hôte → jeu. */
export type MessageHote =
  | {
      protocole: typeof PROTOCOLE;
      type: "init";
      contrat: 1;
      surface: Surface;
      /** Identifiant du joueur (téléphone seulement). */
      joueur?: { id: string; pseudo: string; astre: string; couleur: string };
      langue: "fr";
      reduireMouvements: boolean;
      /** Taille de la zone du jeu, en pixels CSS, au moment de l’init. */
      taille: { largeur: number; hauteur: number };
      /** `horloge serveur − Date.now()` en ms : `Date.now() + decalageHorloge` est l’heure du serveur. */
      decalageHorloge: number;
      /** Vitesse de l’horloge (1 en partie ; > 1 seulement en mode de développement). */
      vitesseHorloge: number;
      /** Fin de la sous-phase en cours (heure serveur) ou null. */
      finA: number | null;
      /** Jetons de design du site (`tokens.css`), sans les deux tirets : { "c-nuit": "#0E1652", "r-carte": "22px", … }. */
      jetons: Record<string, string>;
    }
  | { protocole: typeof PROTOCOLE; type: "vue"; seq: number; vue: unknown }
  | { protocole: typeof PROTOCOLE; type: "phase"; nom: "intro" | "jeu" | "resultats"; finA: number | null }
  | { protocole: typeof PROTOCOLE; type: "pause" }
  | { protocole: typeof PROTOCOLE; type: "reprise" };

/** Un message hôte sans son champ `protocole` (distribué sur chaque cas de l’union). */
export type SansProtocole<T> = T extends unknown ? Omit<T, "protocole"> : never;

/** Messages jeu → hôte, après vérification de forme par `lireMessageJeu`. */
export type MessageJeu =
  | { type: "pret" }
  | { type: "envoyer"; message: unknown }
  | { type: "son"; id: string }
  | { type: "erreur"; texte: string };

export function octets(valeur: unknown): number | null {
  try {
    const t = JSON.stringify(valeur);
    return t === undefined ? null : new TextEncoder().encode(t).length;
  } catch {
    return null;
  }
}

/**
 * Vérifie la forme d’une enveloppe reçue du jeu. Renvoie `null` pour tout ce qui n’est pas conforme (type inconnu,
 * champ manquant, trop gros, mauvaise version) : l’hôte l’ignore, il ne plante jamais à cause du jeu.
 */
export function lireMessageJeu(donnees: unknown): MessageJeu | null {
  if (typeof donnees !== "object" || donnees === null || Array.isArray(donnees)) return null;
  const d = donnees as Record<string, unknown>;
  if (d["protocole"] !== PROTOCOLE) return null;
  const taille = octets(d);
  if (taille === null || taille > ENVELOPPE_MAX_OCTETS) return null;
  switch (d["type"]) {
    case "pret":
      return { type: "pret" };
    case "envoyer": {
      if (!("message" in d)) return null;
      const t = octets(d["message"]);
      if (t === null || t > MESSAGE_MAX_OCTETS) return null;
      return { type: "envoyer", message: d["message"] };
    }
    case "son":
      return typeof d["id"] === "string" && d["id"].length > 0 && d["id"].length <= 40 ? { type: "son", id: d["id"] } : null;
    case "erreur":
      return typeof d["texte"] === "string" ? { type: "erreur", texte: d["texte"].slice(0, TEXTE_ERREUR_MAX) } : null;
    default:
      return null;
  }
}

/** Limiteur de débit à fenêtre d’une seconde : `permis()` renvoie false au-delà de `max` appels dans la seconde. */
export function limiteurDebit(max: number, maintenant: () => number = () => Date.now()): { permis(): boolean } {
  let debut = 0;
  let n = 0;
  return {
    permis() {
      const t = maintenant();
      if (t - debut >= 1000) {
        debut = t;
        n = 0;
      }
      n++;
      return n <= max;
    },
  };
}
