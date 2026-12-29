// Logique pure de la reconnexion à la salle (sans React ni réseau) : testable seule.
// Ce module n’importe rien, pas même @blink/shared, pour tourner sous `node --test`.

/** Rythme de reconnexion, en millisecondes. La dernière valeur se répète. */
export const ATTENTES_MS = [800, 1500, 2500, 4000, 6000] as const;

/** Code envoyé à l’ancienne connexion quand le même appareil se connecte ailleurs. */
export const CODE_FERMETURE_AUTRE_ONGLET = 4001;

/** Durée pendant laquelle « salle introuvable » est retentée (le serveur peut redémarrer). */
export const DELAI_INTROUVABLE_MS = 15_000;

/** Délai avant la tentative numéro `tentative` (0 pour la première). */
export function attenteReconnexion(tentative: number): number {
  const i = Math.max(0, Math.min(Math.floor(tentative), ATTENTES_MS.length - 1));
  return ATTENTES_MS[i] ?? 6000;
}

/** Une salle introuvable est définitive seulement après `DELAI_INTROUVABLE_MS` d’échecs d’affilée. */
export function introuvableDefinitif(premierEchecMs: number | null, maintenantMs: number, delaiMs = DELAI_INTROUVABLE_MS): boolean {
  return premierEchecMs !== null && maintenantMs - premierEchecMs >= delaiMs;
}

/** La salle s’est fermée d’elle-même après le podium : la partie est finie, pas perdue. Le résultat reste à l’écran. */
export function fermeeApresLePodium(statut: string, phase: string | undefined): boolean {
  return statut === "introuvable" && phase === "podium";
}

/** Faut-il lancer une reconnexion au retour de veille ou du réseau ? */
export function doitRelancerAuRetour(e: {
  actif: boolean;
  definitif: boolean;
  enCours: boolean;
  salleOuverte: boolean;
  salleExiste: boolean;
}): "rien" | "joindre" | "quitter-puis-joindre" {
  if (!e.actif || e.definitif || e.enCours) return "rien";
  if (e.salleExiste) return e.salleOuverte ? "rien" : "quitter-puis-joindre";
  // Pas de salle : on relance tout de suite, sans attendre les 6 s que peut durer un minuteur de reconnexion déjà armé.
  return "joindre";
}

/** Sans réponse du serveur dans ce délai au retour de veille, la connexion est morte. */
export const SONDE_MS = 2500;
/** Une entrée dans la salle qui n’aboutit pas dans ce délai est abandonnée, puis retentée. */
export const ENTREE_MAX_MS = 10_000;

/**
 * La connexion répond-elle encore ? Un téléphone verrouillé la garde « ouverte » alors que le serveur l’a coupée : l’écran
 * restait figé et chaque appui se perdait. Rend de quoi annuler la question.
 */
export function sonder(room: { ping(reponse: () => void): void }, surMorte: () => void, delaiMs = SONDE_MS): () => void {
  const garde = setTimeout(surMorte, delaiMs);
  const annuler = () => clearTimeout(garde);
  try {
    room.ping(annuler);
  } catch {
    // Connexion déjà fermée : le délai conclut.
  }
  return annuler;
}

/** `promesse`, ou un échec au bout de `delaiMs`. Aboutie trop tard, sa valeur passe à `tropTard`. */
export function avantDelai<T>(promesse: Promise<T>, delaiMs: number, tropTard: (valeur: T) => void): Promise<T> {
  return new Promise<T>((aboutir, echouer) => {
    let fini = false;
    const garde = setTimeout(() => {
      fini = true;
      echouer(new Error("Le serveur ne répond pas."));
    }, delaiMs);
    promesse.then(
      (valeur) => {
        clearTimeout(garde);
        if (fini) tropTard(valeur);
        else aboutir(valeur);
      },
      (e: unknown) => {
        clearTimeout(garde);
        echouer(e);
      },
    );
  });
}

/** Filtre anti-doublon : renvoie les éléments jamais vus et les enregistre. */
export function garderNeufs<T extends { id: string }>(vus: Set<string>, lot: readonly T[]): T[] {
  const neufs = lot.filter((e) => !vus.has(e.id));
  neufs.forEach((e) => vus.add(e.id));
  return neufs;
}

/** Refus d’entrée d’un 9e joueur au lobby (`ServerError` 409). Un joueur qui a déjà sa place ne le reçoit jamais. */
export function estPartiePleine(e: unknown): boolean {
  return (e as { code?: number } | null)?.code === 409;
}

/** Ce téléphone n’a pas de place : partie complète, déjà trop avancée, ou quittée. Tout autre code est passager. */
export function sansPlace(code: string | undefined): boolean {
  return code === "partie_pleine" || code === "spectateur";
}

/** La vue reçue, si elle est bien celle du mini-jeu en cours : au retour d’une coupure, l’état arrive avant sa vue. */
export function vueDuMiniJeu(recue: { miniJeuId: string; vue: unknown } | null, miniJeuId: string | undefined): unknown {
  return !recue || (miniJeuId !== undefined && recue.miniJeuId !== miniJeuId) ? null : recue.vue;
}

/**
 * Coupe la reconnexion du SDK : le serveur ne garde pas les places de Colyseus, ses essais échouent donc toujours. La page
 * se croyait connectée pendant ce temps, puis recevait 4003, le code du SDK pour cet échec et aussi le nôtre pour « tu as
 * quitté la partie » : une coupure d’un instant sortait le joueur. Notre reconnexion part aussitôt.
 */
export function reconnecterSoiMeme(room: { reconnection: { enabled: boolean } }): void {
  room.reconnection.enabled = false;
}

/** Code d’erreur du serveur quand une télé rejoint sans le bon jeton (littéral : copie de CODE_REFUS_JETON_TELE de @blink/shared, comparée dans les tests). */
export const CODE_REFUS_JETON = 403;

/** Une erreur d’entrée est-elle le refus définitif du jeton télé ? */
export function estRefusJetonTele(e: unknown): boolean {
  return (e as { code?: number } | null)?.code === CODE_REFUS_JETON;
}

interface Stockage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

const cleJeton = (code: string) => `blink:jetonTele:${code}`;

/** Jeton télé gardé pour cette partie (sessionStorage), ou undefined. */
export function lireJetonTele(stockage: Stockage | null, code: string): string | undefined {
  try {
    return stockage?.getItem(cleJeton(code)) || undefined;
  } catch {
    return undefined;
  }
}

export function garderJetonTele(stockage: Stockage | null, code: string, jeton: string): void {
  try {
    stockage?.setItem(cleJeton(code), jeton);
  } catch {
    /* stockage indisponible : la télé ne pourra pas revenir après un rechargement */
  }
}

/** Fenêtre pendant laquelle une autre connexion de ce même onglet explique un 4001. */
export const FENETRE_AUTO_4001_MS = 30_000;

export interface DebutConnexion {
  id: number;
  /** Instant (ms) où la tentative de connexion a démarré. */
  t: number;
}

/**
 * Le 4001 reçu par la salle courante signifie-t-il « un autre onglet a repris la place » (définitif) ?
 * Non si cet onglet a lui-même lancé une autre connexion récemment (reconnexions concurrentes, double effet
 * de React en développement, joinById abouti tard côté serveur) : le serveur a alors fermé « l’ancienne »
 * connexion de ce même onglet, et il faut simplement se reconnecter.
 */
export function quatre001Definitif(e: { debuts: readonly DebutConnexion[]; idCourant: number | null; maintenant: number; fenetreMs?: number }): boolean {
  const fenetre = e.fenetreMs ?? FENETRE_AUTO_4001_MS;
  return !e.debuts.some((d) => d.id !== e.idCourant && e.maintenant - d.t < fenetre);
}
