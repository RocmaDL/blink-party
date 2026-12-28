// Un faux téléphone : il reçoit ce que reçoit un vrai (état public, état privé, vue de mini-jeu) et répond par les mêmes
// messages. Il ne connaît que sa `Liaison` : le réseau (index.ts) ou le moteur dans ce processus (partie-rapide.ts).
//
// Règle : une réception ne fait que programmer, jamais envoyer. Dans le même processus, le moteur appelle ce téléphone au
// milieu de sa propre transaction.
import { ASTRES, COULEURS, type Astre, type Couleur, type EtatPrive, type EtatPublic, type MessagesClient } from "@blink/shared";
import { DemandeInconnue, demandeReponse, parierDAvance, parierSurLeDe, repondre, type Hasard } from "./cerveau.js";
import { joueurDeMiniJeu } from "./mini-jeux/registre.js";

export interface Liaison {
  envoyer<K extends keyof MessagesClient>(type: K, message: MessagesClient[K]): void;
  /** Heure du serveur (ms). */
  maintenant(): number;
  /** Minuteur, en temps du serveur. */
  apres(ms: number, rappel: () => void): { annuler(): void };
  /** Bonne réponse du mini-jeu en cours, quand elle se lit (partie dans ce processus). */
  reponseMiniJeu?(): unknown;
}

export interface Caractere {
  /** Temps de réflexion devant une demande du plateau (ms). */
  delaiMin: number;
  delaiMax: number;
  /** `voir` : ne vote jamais « Passer » ; `passer` : vote dès que possible ; `mixte` : une fois sur deux. */
  film: "voir" | "passer" | "mixte";
  entrainement: "jouer" | "passer" | "mixte";
  paris: boolean;
}

export const CARACTERE: Caractere = { delaiMin: 1500, delaiMax: 6000, film: "voir", entrainement: "jouer", paris: true };

/** Ce que le téléphone signale à celui qui surveille la partie. */
export interface Temoin {
  /** Demande que le simulateur ne sait pas traiter. */
  demandeInconnue(joueurId: string, texte: string): void;
  /** La même demande est restée ouverte malgré une réponse. */
  sansEffet(joueurId: string, demande: string, reponse: string): void;
  panneMiniJeu(joueurId: string, miniJeuId: string, erreur: unknown): void;
}

/** Le Capitaine peut passer pour un joueur endormi à partir de là (attente-moteur.ts, `PASSER_APRES_MS`), et la marge du réseau. */
const PASSER_APRES_MS = 30_000;
const MARGE_MS = 400;
/** Une réponse est prise en compte tout de suite ; passé ce temps, elle est refusée ou perdue. */
const SANS_EFFET_MS = 4000;

export class FauxTelephone {
  etat: EtatPublic | null = null;
  prive: EtatPrive | null = null;
  /** Dernier message envoyé, pour expliquer un refus. */
  dernierEnvoi: { type: string; message: unknown; a: number } | null = null;
  private vue: { miniJeuId: string; vue: unknown } | null = null;
  private demande: { cle: string; essai: number; minuteur: { annuler(): void } } | null = null;
  private clePari: string | null = null;
  private cleAvance: string | null = null;
  private readonly votes = new Set<string>();
  private cleCapitaine: string | null = null;
  private miniJeu: { cle: string; regarder(): void } | null = null;
  private sommeil: { duree: number; jusquA: number | null } | null = null;
  private coupe = false;

  constructor(
    private readonly liaison: Liaison,
    private readonly h: Hasard & { lireEtat?(): number },
    private readonly caractere: Caractere,
    private readonly temoin: Temoin,
  ) {}

  // ---------- Réceptions ----------

  recevoirEtat(etat: EtatPublic): void {
    this.etat = etat;
    this.reveiller();
  }

  recevoirPrive(prive: EtatPrive): void {
    this.prive = prive;
    this.reveiller();
  }

  recevoirVue(vue: { miniJeuId: string; vue: unknown }): void {
    this.vue = vue;
    this.reveiller();
  }

  // ---------- Scénarios ----------

  /** À sa prochaine décision sur le plateau, le joueur ne répond plus pendant `ms`. */
  sEndormir(ms: number): void {
    this.sommeil = { duree: ms, jusquA: null };
  }

  /** La liaison est perdue : plus rien ne part, tout ce qui était prévu est oublié. */
  couper(): void {
    this.coupe = true;
    this.demande?.minuteur.annuler();
    this.demande = null;
    this.miniJeu = null;
    this.vue = null;
    this.clePari = this.cleAvance = this.cleCapitaine = null;
    this.votes.clear();
  }

  rebrancher(): void {
    this.coupe = false;
  }

  get endormi(): boolean {
    return this.sommeil?.jusquA != null;
  }

  // ---------- Lobby ----------

  /** Premier astre et première couleur libres. `reserves` : ceux déjà demandés par les autres faux téléphones. */
  choisirProfil(pseudo: string, reserves: Set<string>): boolean {
    const prive = this.prive;
    if (prive?.actionAttendue?.type !== "profil") return false;
    const astre = ASTRES.find((a) => !prive.astresPris.includes(a) && !reserves.has(a));
    const couleur = (Object.keys(COULEURS) as Couleur[]).find((c) => !prive.couleursPrises.includes(c) && !reserves.has(c));
    if (!astre || !couleur) return false;
    reserves.add(astre).add(couleur);
    this.envoyer("profil", { pseudo, astre: astre as Astre, couleur });
    return true;
  }

  // ---------- Suite des réceptions ----------

  private envoyer<K extends keyof MessagesClient>(type: K, message: MessagesClient[K]): void {
    if (this.coupe) return;
    this.dernierEnvoi = { type, message, a: this.liaison.maintenant() };
    this.liaison.envoyer(type, message);
  }

  private plusTard(ms: number, fn: () => void): { annuler(): void } {
    return this.liaison.apres(ms, () => {
      if (!this.coupe && !this.endormi) fn();
    });
  }

  private delai(facteur = 1): number {
    return Math.round(this.h.entier(this.caractere.delaiMin, Math.max(this.caractere.delaiMin, this.caractere.delaiMax)) * facteur);
  }

  private reveiller(): void {
    if (this.coupe || !this.etat || !this.prive) return;
    this.repondreALaDemande();
    this.parier();
    this.voter();
    this.passerPourUnEndormi();
    this.jouer();
  }

  /** Tout ce qui distingue une demande d’une autre : la même question posée deux fois n’a pas la même clé. */
  private cleDemande(): string | null {
    const { etat, prive } = this;
    if (!etat || !prive || !demandeReponse(prive.actionAttendue)) return null;
    return JSON.stringify([etat.phase, etat.tour, etat.joueurActifId, etat.attente?.depuis ?? null, prive.actionAttendue, prive.inventaire]);
  }

  private repondreALaDemande(): void {
    const cle = this.cleDemande();
    if (cle === (this.demande?.cle ?? null)) return;
    this.demande?.minuteur.annuler();
    this.demande = null;
    if (cle === null) return;
    if (this.sommeil && this.sommeil.jusquA === null) {
      this.sommeil.jusquA = this.liaison.maintenant() + this.sommeil.duree;
      this.liaison.apres(this.sommeil.duree, () => {
        this.sommeil = null;
        this.demande = null;
        this.reveiller();
      });
    }
    this.programmerReponse(cle, 0, this.delai());
  }

  private programmerReponse(cle: string, essai: number, ms: number): void {
    const minuteur = this.plusTard(ms, () => {
      const { etat, prive } = this;
      if (!etat || !prive || this.cleDemande() !== cle) return;
      const type = prive.actionAttendue?.type ?? "?";
      if (essai > 0) this.temoin.sansEffet(prive.joueurId, type, JSON.stringify(this.dernierEnvoi));
      this.programmerReponse(cle, essai + 1, SANS_EFFET_MS);
      try {
        for (const action of repondre(etat, prive, this.h, essai)) this.envoyer("action", action);
      } catch (e) {
        if (!(e instanceof DemandeInconnue)) throw e;
        this.temoin.demandeInconnue(prive.joueurId, e.message);
      }
    });
    this.demande = { cle, essai, minuteur };
  }

  private parier(): void {
    const { etat, prive } = this;
    if (!etat || !prive || !this.caractere.paris) return;
    if (!prive.pari?.ouvert) this.clePari = null;
    else {
      const cle = `${etat.tour}:${prive.pari.surJoueurId}`;
      if (this.clePari !== cle) {
        this.clePari = cle;
        this.plusTard(this.h.entier(800, 4000), () => {
          if (!this.etat || !this.prive || this.clePari !== cle) return;
          const action = parierSurLeDe(this.etat, this.prive, this.h);
          if (action) this.envoyer("action", action);
        });
      }
    }
    const moment = prive.parisAvance ? `${etat.phase}:${etat.tour}:${etat.joueurActifId}` : null;
    if (moment === this.cleAvance) return;
    this.cleAvance = moment;
    if (moment === null) return;
    this.plusTard(this.h.entier(500, 7000), () => {
      if (!this.etat || !this.prive || this.cleAvance !== moment) return;
      const action = parierDAvance(this.etat, this.prive, this.h);
      if (action) this.envoyer("action", action);
    });
  }

  /** Clé de l’écran que l’on passe d’un commun accord (film ou entraînement), et l’humeur du joueur devant lui. */
  private ecranAPasser(): { cle: string; humeur: string } | null {
    const film = this.etat?.presentation;
    if (film) return { cle: film.cle, humeur: this.caractere.film };
    const essai = this.etat?.miniJeu?.entrainement;
    return essai ? { cle: essai.cle, humeur: this.caractere.entrainement } : null;
  }

  private voter(): void {
    const ecran = this.ecranAPasser();
    if (!ecran || this.votes.has(ecran.cle)) return;
    this.votes.add(ecran.cle);
    if (ecran.humeur !== "passer" && (ecran.humeur !== "mixte" || this.h.suivant() < 0.5)) return;
    this.plusTard(this.delai(), () => {
      if (this.ecranAPasser()?.cle === ecran.cle) this.envoyer("passer", { cle: ecran.cle });
    });
  }

  /** Le Capitaine passe pour celui que l’on attend depuis 30 s. */
  private passerPourUnEndormi(): void {
    const { etat, prive } = this;
    const attente = prive?.estCapitaine ? etat?.attente : null;
    const cle = attente ? `${attente.depuis}:${attente.joueurs.join()}` : null;
    if (cle === this.cleCapitaine) return;
    this.cleCapitaine = cle;
    if (!attente || cle === null) return;
    this.plusTard(Math.max(0, attente.depuis + PASSER_APRES_MS + MARGE_MS - this.liaison.maintenant()), () => {
      if (this.cleCapitaine === cle) this.envoyer("capitaine:passer", {});
    });
  }

  // ---------- Mini-jeux ----------

  /** Fin du jeu ou de l’entraînement en cours, si ce joueur y joue ; `null` sinon. */
  private finDuJeu(cle: string): number | null {
    const mj = this.etat?.miniJeu;
    if (this.coupe || this.endormi || this.etat?.phase !== "mini_jeu" || !mj || `${mj.numero}:${mj.sousPhase}` !== cle) return null;
    if (mj.sousPhase !== "jeu" && mj.sousPhase !== "entrainement") return null;
    return this.prive?.actionAttendue?.type === "mini_jeu" ? this.etat.phaseFinA : null;
  }

  /** La vue ou la phase a changé : le bot du jeu regarde s’il y a une question pour lui. */
  private jouer(): void {
    const { etat, prive } = this;
    const mj = etat?.phase === "mini_jeu" ? etat.miniJeu : null;
    if (!mj || !prive) return;
    const cle = `${mj.numero}:${mj.sousPhase}`;
    if (this.finDuJeu(cle) === null) return;
    if (this.miniJeu?.cle !== cle) {
      const table = () => (this.etat?.joueurs ?? []).map((j) => ({ id: j.id, pseudo: j.pseudo, avatar: j.astre, couleur: j.couleur, connecte: j.connecte }));
      const soi = table().find((j) => j.id === prive.joueurId) ?? { id: prive.joueurId, pseudo: "", avatar: "", couleur: "", connecte: true };
      const joue = joueurDeMiniJeu(mj.id, {
        joueur: soi,
        graine: this.h.entier(0, 2 ** 31 - 1),
        table,
        vue: () => (this.vue?.miniJeuId === mj.id ? this.vue.vue : null),
        finJeuA: () => this.finDuJeu(cle),
        maintenant: () => this.liaison.maintenant(),
        apres: (ms, rappel) => this.liaison.apres(ms, rappel),
        envoyer: (message) => {
          if (this.finDuJeu(cle) !== null) this.envoyer("miniJeu", { message });
        },
        ...(this.liaison.reponseMiniJeu ? { reponse: () => this.liaison.reponseMiniJeu?.() } : {}),
        panne: (erreur) => this.temoin.panneMiniJeu(prive.joueurId, mj.id, erreur),
      });
      if (!joue) this.temoin.panneMiniJeu(prive.joueurId, mj.id, new Error("mini-jeu absent du registre"));
      this.miniJeu = { cle, regarder: joue?.regarder ?? (() => undefined) };
    }
    this.miniJeu.regarder();
  }
}
