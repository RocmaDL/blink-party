// Pilote des bots d’un mini-jeu : montre à chaque bot la vue de son téléphone, lui demande ses messages
// (`module.bot`, écrit par l’auteur du jeu) et les envoie à l’heure dite, par le même chemin que les humains.
//
// Une seule logique pour la vraie partie (`bots/bots.ts`), « jouer seul » (`hote-local.ts`), les essais et le
// simulateur. Code pur : aucune API Node, il est chargé tel quel dans le navigateur.
import type { AleaMiniJeu, BotMiniJeu, IdJoueur, JoueurMiniJeu } from "./contrat.js";
import { Alea, deriverGraine } from "../moteur/alea.js";

/** Messages au plus par question : au-delà, le bot est coupé (une suite infinie ne bloque pas le serveur). */
export const MESSAGES_BOT_MAX = 50;

export interface EnvironnementBots {
  bot: BotMiniJeu;
  /** Graine du tour : chaque bot en tire son propre hasard. Le bot ne la voit pas. */
  graine: number;
  joueurs(): JoueurMiniJeu[];
  /** Dernière vue du téléphone de ce bot. */
  vue(id: IdJoueur): unknown;
  /** `instance.bonneReponse?.()`, ou `undefined`. */
  reponse(): unknown;
  maintenant(): number;
  /** Fin de la phase jeu ; `null` hors du jeu : aucun bot n’agit. */
  finJeuA(): number | null;
  apres(ms: number, rappel: () => void): { annuler(): void };
  /** Envoie le message par le même chemin qu’un téléphone. Un refus ne doit pas lever d’exception. */
  envoyer(id: IdJoueur, message: unknown): void;
  /** Le code du bot a levé une exception : ce bot se tait jusqu’à la fin, la partie continue. */
  panne(id: IdJoueur, erreur: unknown): void;
}

interface Suivi {
  alea: Alea;
  niveau: number;
  /** Repère de la question en cours, et ceux déjà traités. */
  question: string | null;
  traitees: Set<string>;
  minuteurs: { annuler(): void }[];
  /** Un regard est déjà programmé (plusieurs vues d’affilée n’en font qu’un). */
  prevu: boolean;
  enPanne: boolean;
}

export class PiloteBots {
  private readonly suivis = new Map<IdJoueur, Suivi>();

  constructor(private readonly env: EnvironnementBots) {}

  enPanne(id: IdJoueur): boolean {
    return this.suivis.get(id)?.enPanne ?? false;
  }

  /**
   * Le téléphone de ce bot vient de changer (ou le jeu commence, ou le bot prend la place d’un joueur parti). Le regard
   * est différé d’un tour d’horloge : la vue peut partir au milieu d’une fonction du jeu.
   */
  regarder(id: IdJoueur): void {
    const s = this.suivi(id);
    if (s.prevu || s.enPanne) return;
    s.prevu = true;
    this.env.apres(0, () => {
      s.prevu = false;
      try {
        this.evaluer(id, s);
      } catch (e) {
        s.enPanne = true;
        this.annuler(s);
        this.env.panne(id, e);
      }
    });
  }

  private suivi(id: IdJoueur): Suivi {
    let s = this.suivis.get(id);
    if (!s) {
      const alea = new Alea(deriverGraine(this.env.graine, 1000 + [...id].reduce((somme, c) => (somme * 31 + c.charCodeAt(0)) | 0, 7)));
      s = { alea, niveau: alea.suivant(), question: null, traitees: new Set(), minuteurs: [], prevu: false, enPanne: false };
      this.suivis.set(id, s);
    }
    return s;
  }

  private annuler(s: Suivi): void {
    for (const m of s.minuteurs) m.annuler();
    s.minuteurs = [];
  }

  private evaluer(id: IdJoueur, s: Suivi): void {
    const { env } = this;
    const finJeuA = env.finJeuA();
    const maintenant = env.maintenant();
    if (finJeuA === null || maintenant >= finJeuA || s.enPanne) return;
    const vue = env.vue(id);
    if (vue === undefined || vue === null) return;
    const question = env.bot.question(vue);
    if (question === s.question) return;
    this.annuler(s);
    s.question = question;
    if (question === null || s.traitees.has(question)) return;
    s.traitees.add(question);
    const joueurs = env.joueurs();
    const joueur = joueurs.find((j) => j.id === id);
    if (!joueur) return;
    const alea: AleaMiniJeu = { suivant: () => s.alea.suivant(), entier: (a, b) => s.alea.entier(a, b), choisir: (l) => s.alea.choisir(l) };
    let n = 0;
    for (const etape of env.bot.repondre({ vue, reponse: env.reponse(), niveau: s.niveau, joueur, joueurs, alea, maintenant, finJeuA })) {
      if (n++ >= MESSAGES_BOT_MAX) break;
      if (!etape || !Number.isFinite(etape.apresMs)) throw new Error(`bot.repondre : étape sans délai valide (${JSON.stringify(etape)})`);
      const delai = Math.max(0, etape.apresMs);
      if (maintenant + delai > finJeuA) continue;
      s.minuteurs.push(env.apres(delai, () => env.envoyer(id, etape.message)));
    }
  }
}
