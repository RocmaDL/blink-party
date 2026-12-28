// Une partie d’essai d’un mini-jeu, sans serveur : ce que reçoit chaque essai écrit par l’auteur (`t.partie(3)`).
// Elle tourne sur `HoteLocal` (même cycle et mêmes contrôles que le moteur) avec une horloge simulée : une partie de
// 10 minutes se joue en quelques millisecondes, et toujours pareil pour la même graine.
import { HoteLocal, RefusHoteLocal } from "../../src/mini-jeux/hote-local.js";
import type { EtatHoteLocal } from "../../src/mini-jeux/hote-local.js";
import type { ModuleMiniJeu } from "../../src/mini-jeux/contrat.js";
import { DUREE_TOTALE_MAX_S } from "../../src/mini-jeux/verification.js";

export interface OptionsPartie {
  /** Téléphones humains, commandés par l’essai ; les autres joueurs sont des bots. Par défaut : tous humains. */
  humains?: number;
  graine?: number;
  /** Phase jeu raccourcie, comme le moteur peut le faire. */
  dureeJeuMs?: number;
  /** `false` : le Capitaine a coupé le son de la télé. */
  sonTele?: boolean;
  /** `true` : la partie s’arrête à l’introduction (par défaut, elle est déjà dans la phase jeu). */
  intro?: boolean;
  dejaJoue?: boolean;
  /** `true` : l’entraînement (`ctx.entrainement`, une seule manche, 90 s au plus) au lieu du vrai jeu. */
  entrainement?: boolean;
}

export interface VueNotee {
  cible: string;
  vue: unknown;
  /** Heure du jeu, et sous-phase au moment de l’envoi. */
  a: number;
  sousPhase: string;
}

/** Le mini-jeu a journalisé une erreur : dans une vraie partie, le tour serait annulé ou une vue perdue. */
export class ErreurPartie extends Error {}

const PAS_MS = 100;
const LIMITE_MS = DUREE_TOTALE_MAX_S * 1000 + 30_000;
/** Heure de départ fixe : les vues d’une même graine sont identiques d’un essai à l’autre. */
export const DEPART_ESSAI = 1_800_000_000_000;

export class PartieEssai {
  readonly hote: HoteLocal;
  readonly vues: VueNotee[] = [];
  /** Messages acceptés et refusés (humains et bots), dans l’ordre. */
  readonly messages: { joueur: string; message: unknown; a: number; refus: string | null; bot: boolean }[] = [];
  private readonly erreurs: string[] = [];
  private debutJeu = 0;

  constructor(
    readonly module: ModuleMiniJeu,
    readonly n: number,
    options: OptionsPartie = {},
    /** Rend le texte affiché par un écran (fourni par la table d’essai). */
    private readonly rendeur: (cible: string, vue: unknown, partie: PartieEssai) => Promise<string> = async () => "",
  ) {
    this.hote = new HoteLocal({
      module,
      joueurs: n,
      humains: options.humains ?? n,
      graine: options.graine ?? 1,
      dejaJoue: options.dejaJoue,
      entrainement: options.entrainement,
      sonTele: options.sonTele,
      dureeJeuMs: options.dureeJeuMs,
      depart: DEPART_ESSAI,
      ecouteur: {
        vueTele: (vue) => this.noter("tele", vue),
        vueTelephone: (id, vue) => this.noter(id, vue),
        refusBot: (joueur, message, refus) => this.messages.push({ joueur, message, a: this.maintenant, refus, bot: true }),
        messageAccepte: (joueur, message) => this.messages.push({ joueur, message, a: this.maintenant, refus: null, bot: !this.humains.includes(joueur) }),
        journal: (niveau, texte) => {
          if (niveau === "erreur") this.erreurs.push(texte);
        },
      },
    });
    this.hote.demarrer();
    if (!options.intro) this.hote.forcerFin();
    this.debutJeu = this.maintenant;
    this.controler();
  }

  // ---------- Lire ----------

  get maintenant(): number {
    return this.hote.maintenant();
  }

  /** Temps écoulé depuis le début de la phase jeu, en ms. */
  get temps(): number {
    return this.maintenant - this.debutJeu;
  }

  get etat(): EtatHoteLocal {
    return this.hote.etat();
  }

  get joueurs(): string[] {
    return this.etat.joueurs.map((j) => j.id);
  }

  get humains(): string[] {
    return this.etat.joueurs.filter((j) => j.humain).map((j) => j.id);
  }

  /** Dernière vue de la télé (`"tele"`) ou d’un joueur (`"j1"`). */
  vue<T = Record<string, unknown>>(cible: string): T {
    return this.hote.derniereVue(cible) as T;
  }

  /** La bonne réponse de la question en cours (`instance.bonneReponse()`). */
  reponse<T = unknown>(): T {
    return this.hote.bonneReponse() as T;
  }

  /** Repère de la question posée à ce joueur, selon `bot.question`, ou `null` : la même lecture que le bot. */
  question(id = "j1"): string | null {
    if (this.etat.sousPhase !== "jeu") return null;
    const vue = this.vue(id);
    return vue ? this.module.bot.question(vue) : null;
  }

  /** Ce que le moteur donne au jeu par `ctx.finJeuA()`. */
  get finJeuA(): number {
    return this.hote.finDuJeuA() ?? Number.NaN;
  }

  // ---------- Agir ----------

  /** Envoie un message comme le ferait un téléphone. Rend le texte du refus, ou `null` s’il est accepté. */
  envoyer(joueur: string, message: unknown): string | null {
    let refus: string | null = null;
    try {
      this.hote.envoyer(joueur, message);
    } catch (e) {
      if (!(e instanceof RefusHoteLocal)) throw e;
      refus = e.message;
      this.messages.push({ joueur, message, a: this.maintenant, refus, bot: false });
    }
    this.controler();
    return refus;
  }

  avancer(ms: number): void {
    this.hote.avancer(ms);
    this.controler();
  }

  /** Pas (ms) jusqu’au dixième de seconde où part le prochain minuteur : rien ne change avant. */
  pasJusquAuProchainMinuteur(): number {
    const a = this.hote.prochaineEcheance();
    return a === null ? PAS_MS : Math.max(1, Math.ceil((a - this.maintenant) / PAS_MS)) * PAS_MS;
  }

  /** Avance jusqu’à ce que la condition soit vraie ; échoue si elle ne l’est jamais. `saut` : de combien avancer entre deux essais. */
  jusqua(condition: () => boolean, quoi = "la condition attendue", saut: () => number = () => PAS_MS): void {
    const limite = this.maintenant + LIMITE_MS;
    while (this.maintenant < limite) {
      if (condition()) return;
      if (this.etat.sousPhase === "termine" || this.etat.sousPhase === "annule") break;
      this.avancer(saut());
    }
    if (!condition()) throw new Error(`${quoi} : jamais arrivé (sous-phase « ${this.etat.sousPhase} »)`);
  }

  /** Avance jusqu’à la prochaine question posée à ce joueur (tout de suite s’il y en a déjà une). */
  jusquaQuestion(id = "j1"): string {
    this.jusqua(() => this.question(id) !== null, `une question pour ${id}`);
    return this.question(id) as string;
  }

  /** Avance jusqu’à ce que la question en cours de ce joueur soit close. */
  finDeQuestion(id = "j1"): void {
    const avant = this.question(id);
    this.jusqua(() => this.question(id) !== avant, "la fin de la question");
  }

  deconnecter(id: string): void {
    this.hote.deconnecter(id);
    this.controler();
  }

  reconnecter(id: string): void {
    this.hote.reconnecter(id);
    this.controler();
  }

  /** Laisse la partie aller à sa fin naturelle, et rend le classement (du 1er au dernier). */
  finir(): string[] {
    this.jusqua(() => this.etat.sousPhase !== "jeu" && this.etat.sousPhase !== "intro", "la fin du jeu");
    return this.classement;
  }

  /** Arrête la phase jeu tout de suite, comme le moteur peut le faire, et rend le classement. */
  couper(): string[] {
    this.hote.forcerFin();
    this.controler();
    return this.classement;
  }

  get classement(): string[] {
    const c = this.etat.classement;
    if (!c) throw new ErreurPartie(`Pas de classement : ${this.etat.raisonAnnulation ?? `sous-phase « ${this.etat.sousPhase} »`}`);
    return c;
  }

  /** Texte affiché par le vrai écran web pour la dernière vue de la télé ou d’un joueur. */
  ecran(cible: string): Promise<string> {
    return this.rendeur(cible, this.vue(cible), this);
  }

  /** Lève une exception si le mini-jeu a journalisé une erreur depuis le dernier contrôle. */
  controler(): void {
    if (this.erreurs.length > 0) throw new ErreurPartie(this.erreurs.splice(0).join("\n"));
  }

  private noter(cible: string, vue: unknown): void {
    this.vues.push({ cible, vue, a: this.hote?.maintenant() ?? DEPART_ESSAI, sousPhase: this.hote?.etat().sousPhase ?? "intro" });
  }
}
