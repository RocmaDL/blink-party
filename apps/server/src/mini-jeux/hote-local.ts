// Hôte local de mini-jeu : rejoue le cycle du moteur (`moteur/mini-jeu-moteur.ts`) SANS serveur ni salle, pour le
// mode de développement « jouer ce mini-jeu seul » (page /dev/mini-jeu/[id] du site) et pour les tests.
//
// Code pur (aucune API Node, aucun réseau) : il est chargé tel quel dans le navigateur. Il réutilise les fonctions
// pures du cœur (classement, schémas, tailles, vérification de la déclaration, graine, horloge simulée) et recopie
// seulement le chaînage des phases. Ce qui diffère du vrai moteur est listé dans docs/mini-jeux/README.md :
// pas de récompenses, pas de plateau, pas de reprise après redémarrage, pas de minimum de joueurs côté plateau.
import { classerParScores } from "./classement.js";
import type { ContexteMiniJeu, InstanceMiniJeu, JoueurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { tailleJson, validerSchema, type Schema } from "./schema.js";
import { DEBIT_MAX_MESSAGES_PAR_SECONDE, MESSAGE_MAX_OCTETS, VUE_MAX_OCTETS, verifierDeclaration } from "./verification.js";
import { Alea, deriverGraine } from "../moteur/alea.js";
import { HorlogeSimulee } from "../moteur/horloge.js";
import { DUREES } from "../moteur/reglages.js";

export type SousPhaseLocale = "intro" | "jeu" | "resultats" | "termine" | "annule";

export interface JoueurLocal {
  id: string;
  pseudo: string;
  astre: string;
  couleur: string;
  /** Piloté par une personne (téléphone simulé) ; sinon bot. */
  humain: boolean;
  connecte: boolean;
  /** Parti en cours de jeu (déconnecté pendant l’intro ou le jeu) et pas revenu. */
  parti: boolean;
}

export interface EtatHoteLocal {
  sousPhase: SousPhaseLocale;
  /** Fin de la sous-phase courante (horloge locale), ou `null`. */
  finA: number | null;
  classement: string[] | null;
  /** Raison de l’annulation du tour, le cas échéant. */
  raisonAnnulation: string | null;
  faitsMarquants: string[];
  joueurs: JoueurLocal[];
}

export interface EcouteurHoteLocal {
  vueTele?(vue: unknown): void;
  vueTelephone?(joueurId: string, vue: unknown): void;
  /** Appelé à chaque changement d’état (phase, déconnexion, classement…). */
  changement?(etat: EtatHoteLocal): void;
  /** Texte du journal (erreurs du jeu, vues refusées, débit dépassé…). */
  journal?(niveau: "info" | "avertissement" | "erreur", texte: string): void;
}

export interface OptionsHoteLocal {
  module: ModuleMiniJeu;
  /** Nombre de téléphones humains simulés (les autres joueurs sont des bots). */
  humains: number;
  /** Nombre total de joueurs, 3 à 8. */
  joueurs: number;
  graine: number;
  /** Rejoue la version « rappel » (déjà joué dans la partie). */
  dejaJoue?: boolean;
  /** Début de l’horloge locale (par défaut `Date.now()`). */
  depart?: number;
  ecouteur?: EcouteurHoteLocal;
}

const PLAFOND_MINI_JEU_MS = 240_000;
const MESSAGES_BOT_MAX = 50;
const PROFIL: Pick<JoueurLocal, "pseudo" | "astre" | "couleur">[] = [
  { pseudo: "Inès", astre: "comete", couleur: "pomme" },
  { pseudo: "Tom", astre: "anneau", couleur: "tomate" },
  { pseudo: "Léa", astre: "soleil", couleur: "mandarine" },
  { pseudo: "Samir", astre: "nuage", couleur: "lagon" },
  { pseudo: "Nina", astre: "croissant", couleur: "ciel" },
  { pseudo: "Bot Lune", astre: "fusee", couleur: "lune" },
  { pseudo: "Bot Mars", astre: "etoile", couleur: "violette" },
  { pseudo: "Bot Éclair", astre: "satellite", couleur: "citron" },
];

/** Refus d’un message : texte à montrer au joueur (le vrai moteur le renvoie par une `ErreurJeu`). */
export class RefusHoteLocal extends Error {}

export class HoteLocal {
  readonly horloge: HorlogeSimulee;
  readonly module: ModuleMiniJeu;
  private readonly ecouteur: EcouteurHoteLocal;
  private readonly joueurs: JoueurLocal[];
  private readonly graine: number;
  private readonly dejaJoue: boolean;
  private readonly minuteurs: { annuler(): void }[] = [];
  private readonly debit = new Map<string, { debut: number; n: number; journalise: boolean }>();
  private instance: InstanceMiniJeu | null = null;
  private sousPhase: SousPhaseLocale = "intro";
  private finPhaseA: number | null = null;
  private finJeuA: number | null = null;
  private dureeJeuMs = 0;
  private enDemarrage = false;
  private introDemandee = false;
  private jeuDemande = false;
  private classement: string[] | null = null;
  private raison: string | null = null;
  private faits: string[] = [];
  private derniereVueTele: unknown = null;
  private dernieresVues = new Map<string, unknown>();

  constructor(options: OptionsHoteLocal) {
    const problemes = verifierDeclaration(options.module.declaration);
    if (problemes.length > 0) throw new Error(`Déclaration invalide : ${problemes.join(" ; ")}`);
    const decl = options.module.declaration;
    if (options.joueurs < decl.joueursMin || options.joueurs > decl.joueursMax) {
      throw new Error(`${decl.id} se joue de ${decl.joueursMin} à ${decl.joueursMax} joueurs (${options.joueurs} demandés).`);
    }
    this.module = options.module;
    this.horloge = new HorlogeSimulee(options.depart ?? Date.now());
    this.ecouteur = options.ecouteur ?? {};
    this.graine = options.graine | 0;
    this.dejaJoue = options.dejaJoue ?? false;
    const humains = Math.max(0, Math.min(options.humains, options.joueurs));
    this.joueurs = Array.from({ length: options.joueurs }, (_, i) => ({
      id: `j${i + 1}`,
      ...(PROFIL[i % PROFIL.length] as (typeof PROFIL)[number]),
      humain: i < humains,
      connecte: true,
      parti: false,
    }));
  }

  // ---------- Lecture ----------

  maintenant(): number {
    return this.horloge.maintenant();
  }

  etat(): EtatHoteLocal {
    return {
      sousPhase: this.sousPhase,
      finA: this.finPhaseA,
      classement: this.classement,
      raisonAnnulation: this.raison,
      faitsMarquants: this.faits,
      joueurs: this.joueurs.map((j) => ({ ...j })),
    };
  }

  /** Dernière vue connue (pour un client qui arrive ou revient), comme `vueMiniJeuCourante` du moteur. */
  derniereVue(cible: "tele" | string): unknown {
    return cible === "tele" ? this.derniereVueTele : (this.dernieresVues.get(cible) ?? null);
  }

  // ---------- Cycle de vie ----------

  /** Crée l’instance et lance l’intro (comme `entrerMiniJeu`). */
  demarrer(): void {
    const joueursMj = this.joueursMiniJeu();
    const participants = joueursMj.map((j) => j.id);
    const alea = new Alea(deriverGraine(this.graine, 0));
    const verifierVue = (vue: unknown, schema: Schema | undefined, cible: string): boolean => {
      const taille = tailleJson(vue);
      let raison: string | null = null;
      if (taille === null) raison = "non sérialisable en JSON";
      else if (taille > VUE_MAX_OCTETS) raison = `trop grosse (${taille} octets, ${VUE_MAX_OCTETS} au plus)`;
      else if (schema) raison = validerSchema(schema, vue, "vue");
      if (raison === null) return true;
      this.ecouteur.journal?.("erreur", `Vue refusée (${cible}) : ${raison}. Elle n’est pas envoyée, le jeu continue.`);
      return false;
    };
    const contexte: ContexteMiniJeu = {
      joueurs: joueursMj,
      classementActuel: participants,
      nombreJoueurs: participants.length,
      graine: this.graine,
      reglages: { sonTele: true },
      langue: "fr",
      numeroTour: 1,
      toursTotal: 1,
      dejaJoue: this.dejaJoue,
      horloge: {
        maintenant: () => this.horloge.maintenant(),
        apres: (ms, rappel) => {
          const m = this.horloge.apres(ms, () => {
            try {
              rappel();
            } catch (e) {
              this.erreurMiniJeu(e);
            }
          });
          this.minuteurs.push(m);
          return m;
        },
      },
      alea: { suivant: () => alea.suivant(), entier: (a, b) => alea.entier(a, b), choisir: (l) => alea.choisir(l) },
      finJeuA: () => this.finJeuA,
      presents: () => this.idsPresents(),
      classer: (scores, departage) => classerParScores(participants, scores, departage),
      tele: {
        afficher: (vue) => {
          try {
            if (!verifierVue(vue, this.module.vues?.tele, "télé")) return;
            this.derniereVueTele = vue;
            this.ecouteur.vueTele?.(vue);
          } catch (e) {
            this.ecouteur.journal?.("erreur", `Erreur à l’envoi d’une vue à la télé : ${String(e)}`);
          }
        },
      },
      telephone: (id) => ({
        afficher: (vue) => {
          try {
            if (!verifierVue(vue, this.module.vues?.telephone, `téléphone ${id}`)) return;
            this.dernieresVues.set(id, vue);
            this.ecouteur.vueTelephone?.(id, vue);
          } catch (e) {
            this.ecouteur.journal?.("erreur", `Erreur à l’envoi d’une vue au téléphone ${id} : ${String(e)}`);
          }
        },
      }),
      signaler: {
        introTerminee: () => {
          if (this.sousPhase !== "intro") return;
          if (this.enDemarrage) this.introDemandee = true;
          else this.finIntro();
        },
        jeuTermine: () => {
          if (this.sousPhase !== "jeu") return;
          if (this.enDemarrage) this.jeuDemande = true;
          else this.finJeu();
        },
      },
    };
    try {
      this.instance = this.module.creer(contexte);
    } catch (e) {
      this.erreurMiniJeu(e);
      return;
    }
    this.enDemarrage = true;
    try {
      this.instance.demarrerIntro();
    } catch (e) {
      this.erreurMiniJeu(e);
      return;
    }
    this.enDemarrage = false;
    this.notifier();
    if (this.introDemandee) {
      this.finIntro();
      return;
    }
    this.minuterPhase(this.dejaJoue ? 5000 : DUREES.introMiniJeuMs, () => this.finIntro());
  }

  /** Avance l’horloge locale (`ms` de temps de jeu, déjà multipliés par la vitesse choisie). */
  avancer(ms: number): void {
    this.horloge.avancer(ms);
  }

  /** Termine tout de suite la sous-phase en cours (intro → jeu, jeu → résultats, résultats → fin). */
  forcerFin(): void {
    if (this.sousPhase === "intro") this.finIntro();
    else if (this.sousPhase === "jeu") this.finJeu();
    else if (this.sousPhase === "resultats") this.finResultats();
  }

  detruire(): void {
    this.annulerMinuteurs();
    if (this.instance) {
      try {
        this.instance.detruire();
      } catch (e) {
        this.ecouteur.journal?.("erreur", `Erreur dans detruire : ${String(e)}`);
      }
      this.instance = null;
    }
  }

  // ---------- Joueurs ----------

  /** Message d’un téléphone (humain ou bot). Lève `RefusHoteLocal` avec le texte à montrer, comme le moteur. */
  envoyer(joueurId: string, message: unknown): void {
    const j = this.joueurs.find((x) => x.id === joueurId);
    if (!j || !this.instance) throw new RefusHoteLocal("Aucun mini-jeu n’est en cours.");
    const decl = this.module.declaration;
    if (j.parti && !decl.retourAutorise) throw new RefusHoteLocal("Tu as quitté ce mini-jeu.");
    if (this.sousPhase !== "jeu" || (this.finJeuA !== null && this.horloge.maintenant() > this.finJeuA)) {
      throw new RefusHoteLocal("Le jeu n’est pas en cours.");
    }
    const taille = tailleJson(message);
    if (taille === null || taille > MESSAGE_MAX_OCTETS) throw new RefusHoteLocal("Message trop gros ou invalide.");
    const maintenant = this.horloge.maintenant();
    const d = this.debit.get(j.id) ?? { debut: maintenant, n: 0, journalise: false };
    if (maintenant - d.debut >= 1000) {
      d.debut = maintenant;
      d.n = 0;
    }
    d.n++;
    this.debit.set(j.id, d);
    if (d.n > DEBIT_MAX_MESSAGES_PAR_SECONDE) {
      if (!d.journalise) {
        d.journalise = true;
        this.ecouteur.journal?.("avertissement", `Débit dépassé (${DEBIT_MAX_MESSAGES_PAR_SECONDE} messages par seconde) par ${j.id} : messages ignorés.`);
      }
      return;
    }
    if (this.module.messages) {
      const raison = validerSchema(this.module.messages, message);
      if (raison !== null) {
        this.ecouteur.journal?.("avertissement", `Message de ${j.id} refusé par le schéma : ${raison}`);
        throw new RefusHoteLocal("Message invalide.");
      }
    }
    let reponse: void | string;
    try {
      reponse = this.instance.recevoir(j.id, message);
    } catch (e) {
      this.ecouteur.journal?.("erreur", `Erreur dans recevoir : ${String(e)}`);
      throw new RefusHoteLocal("Ta réponse n’a pas pu être prise en compte.");
    }
    if (typeof reponse === "string") throw new RefusHoteLocal(reponse);
    this.notifier();
  }

  deconnecter(joueurId: string): void {
    const j = this.joueurs.find((x) => x.id === joueurId);
    if (!j || !j.humain || !j.connecte) return;
    j.connecte = false;
    this.ecouteur.journal?.("info", `${j.pseudo} (${j.id}) se déconnecte.`);
    if (this.instance && this.actif()) {
      // Comme `Partie.notifierMiniJeuDepart` : le joueur est « parti », le jeu est prévenu, le minimum est vérifié.
      j.parti = true;
      try {
        this.instance.joueurDeconnecte(j.id);
      } catch (e) {
        this.ecouteur.journal?.("erreur", `Erreur dans joueurDeconnecte : ${String(e)}`);
      }
      this.verifierMinimum(false);
    }
    this.notifier();
  }

  reconnecter(joueurId: string): void {
    const j = this.joueurs.find((x) => x.id === joueurId);
    if (!j || !j.humain || j.connecte) return;
    j.connecte = true;
    this.ecouteur.journal?.("info", `${j.pseudo} (${j.id}) revient.`);
    if (this.instance && this.actif()) {
      // Retour autorisé pendant l’intro et le jeu seulement (`Partie.notifierMiniJeuRetour`).
      if (this.module.declaration.retourAutorise && (this.sousPhase === "jeu" || this.sousPhase === "intro")) {
        j.parti = false;
        try {
          this.instance.joueurReconnecte(j.id);
        } catch (e) {
          this.ecouteur.journal?.("erreur", `Erreur dans joueurReconnecte : ${String(e)}`);
        }
      }
      const vue = this.dernieresVues.get(j.id);
      if (vue !== undefined) this.ecouteur.vueTelephone?.(j.id, vue);
    }
    this.notifier();
  }

  private actif(): boolean {
    return this.sousPhase === "intro" || this.sousPhase === "jeu" || this.sousPhase === "resultats";
  }

  // ---------- Interne ----------

  private joueursMiniJeu(): JoueurMiniJeu[] {
    return this.joueurs.map((j) => ({ id: j.id, pseudo: j.pseudo, avatar: j.astre, couleur: j.couleur, connecte: j.connecte || !j.humain }));
  }

  private idsPresents(): Set<string> {
    const bouge = !!(this.module.strategieBot ?? this.module.messageBot);
    const resultat = new Set<string>();
    for (const j of this.joueurs) {
      if (!j.humain) {
        if (bouge) resultat.add(j.id);
      } else if (j.connecte && !j.parti) {
        resultat.add(j.id);
      }
    }
    return resultat;
  }

  private nombrePresentsPourMinimum(): number {
    return this.joueurs.filter((j) => !j.humain || (j.connecte && !j.parti)).length;
  }

  private minuterPhase(ms: number, rappel: () => void): void {
    this.finPhaseA = this.horloge.maintenant() + ms;
    const m = this.horloge.apres(ms, () => {
      try {
        rappel();
      } catch (e) {
        this.erreurMiniJeu(e);
      }
    });
    this.minuteurs.push(m);
  }

  private annulerMinuteurs(): void {
    for (const m of this.minuteurs) m.annuler();
    this.minuteurs.length = 0;
  }

  private notifier(): void {
    this.ecouteur.changement?.(this.etat());
  }

  private erreurMiniJeu(e: unknown): void {
    this.ecouteur.journal?.("erreur", `Exception du mini-jeu : ${e instanceof Error ? (e.stack ?? e.message) : String(e)}. Dans une vraie partie, le tour est annulé.`);
    if (this.sousPhase === "termine" || this.sousPhase === "annule") return;
    this.annuler("Le mini-jeu a rencontré un problème : le tour continue.");
  }

  private annuler(texte: string): void {
    this.annulerMinuteurs();
    try {
      this.instance?.detruire();
    } catch (e) {
      this.ecouteur.journal?.("erreur", `Erreur dans detruire pendant l’annulation : ${String(e)}`);
    }
    this.instance = null;
    this.sousPhase = "annule";
    this.raison = texte;
    this.classement = null;
    this.finPhaseA = null;
    this.notifier();
  }

  /** Minimum de joueurs présents en cours de jeu (même règle que `verifierMinimumMiniJeu`). */
  private verifierMinimum(aLaFin: boolean): boolean {
    if (this.sousPhase !== "jeu" || !this.instance) return false;
    const decl = this.module.declaration;
    if (this.nombrePresentsPourMinimum() >= decl.joueursMin) return false;
    if (!aLaFin && decl.retourAutorise) return false;
    this.annuler("Trop de joueurs ont quitté : le mini-jeu est annulé, le tour continue.");
    return true;
  }

  private finIntro(): void {
    if (this.sousPhase !== "intro" || !this.instance) return;
    this.annulerMinuteurs();
    this.sousPhase = "jeu";
    const decl = this.module.declaration;
    const introMs = this.dejaJoue ? 5000 : DUREES.introMiniJeuMs;
    const plafond = Math.min(decl.dureeMaxSecondes * 1000, PLAFOND_MINI_JEU_MS);
    const jeuMs = Math.max(5000, Math.min(decl.dureeJeuSecondes * 1000, plafond - introMs - DUREES.resultatsMiniJeuMs));
    this.dureeJeuMs = jeuMs;
    this.finJeuA = this.horloge.maintenant() + jeuMs;
    this.finPhaseA = this.finJeuA;
    this.enDemarrage = true;
    try {
      this.instance.demarrerJeu();
    } catch (e) {
      this.erreurMiniJeu(e);
      return;
    }
    this.enDemarrage = false;
    this.notifier();
    if (this.jeuDemande) {
      this.finJeu();
      return;
    }
    this.minuterPhase(jeuMs, () => this.finJeu());
    this.finPhaseA = this.finJeuA;
    try {
      this.planifierBots();
    } catch (e) {
      this.erreurMiniJeu(e);
    }
    this.notifier();
  }

  /** Mêmes règles que `BotsMiniJeu.planifierMiniJeu` : stratégie (plusieurs messages) ou message unique. */
  private planifierBots(): void {
    const module = this.module;
    if (!module.strategieBot && !module.messageBot) return;
    const joueurs = this.joueursMiniJeu();
    const fin = Math.max(2000, Math.min(module.declaration.dureeJeuSecondes * 600, 20_000));
    const aleaDe = (a: Alea) => ({ suivant: () => a.suivant(), entier: (x: number, y: number) => a.entier(x, y), choisir: <T,>(l: readonly T[]): T => a.choisir(l) });
    for (const bot of this.joueurs.filter((j) => !j.humain)) {
      const versJoueur = joueurs.find((j) => j.id === bot.id) as JoueurMiniJeu;
      const essayer = (message: unknown): void => {
        try {
          this.envoyer(bot.id, message);
        } catch (e) {
          if (!(e instanceof RefusHoteLocal)) throw e;
        }
      };
      if (module.strategieBot) {
        const alea = new Alea(deriverGraine(this.graine, 1000 + [...bot.id].reduce((somme, c) => (somme * 31 + c.charCodeAt(0)) | 0, 7)));
        let i = 0;
        let lus = 0;
        for (const etape of module.strategieBot({ joueur: versJoueur, joueurs, alea: aleaDe(alea), dureeJeuMs: this.dureeJeuMs, graine: this.graine })) {
          if (i >= MESSAGES_BOT_MAX || ++lus > 10 * MESSAGES_BOT_MAX) break;
          if (!etape || typeof etape.apresMs !== "number" || !Number.isFinite(etape.apresMs) || etape.apresMs > this.dureeJeuMs) continue;
          i++;
          this.minuteurs.push(this.horloge.apres(Math.max(0, etape.apresMs), () => essayer(etape.message)));
        }
      } else {
        const alea = new Alea(deriverGraine(this.graine, 2000 + Number(bot.id.slice(1))));
        const delai = 1000 + Math.floor(alea.suivant() * (fin - 1000));
        this.minuteurs.push(this.horloge.apres(delai, () => essayer(module.messageBot?.(() => alea.suivant(), versJoueur))));
      }
    }
  }

  private finJeu(): void {
    if (this.sousPhase !== "jeu" || !this.instance) return;
    if (this.verifierMinimum(true)) return;
    this.annulerMinuteurs();
    let resultat: ResultatMiniJeu;
    try {
      resultat = this.instance.terminer();
    } catch (e) {
      this.erreurMiniJeu(e);
      return;
    }
    const participants = this.joueurs.map((j) => j.id);
    const c = resultat?.classement;
    if (!Array.isArray(c) || c.length !== participants.length || new Set(c).size !== c.length || !c.every((id) => participants.includes(id))) {
      this.erreurMiniJeu(new Error("Classement invalide : il doit être complet, sans doublon, et ne contenir que les participants."));
      return;
    }
    // Les joueurs partis (et non revenus) sont classés derniers : le premier parti est le dernier.
    const partis = this.joueurs.filter((j) => j.parti).map((j) => j.id);
    const devant = c.filter((id) => !partis.includes(id));
    this.classement = [...devant, ...[...partis].reverse()];
    this.faits = resultat.faitsMarquants ?? [];
    this.sousPhase = "resultats";
    try {
      this.instance.demarrerResultats();
    } catch (e) {
      this.ecouteur.journal?.("erreur", `Erreur à l’affichage des résultats : ${String(e)}`);
    }
    this.minuterPhase(DUREES.resultatsMiniJeuMs, () => this.finResultats());
    this.notifier();
  }

  private finResultats(): void {
    if (this.sousPhase !== "resultats") return;
    this.annulerMinuteurs();
    try {
      this.instance?.detruire();
    } catch (e) {
      this.ecouteur.journal?.("erreur", `Erreur dans detruire : ${String(e)}`);
    }
    this.instance = null;
    this.sousPhase = "termine";
    this.finPhaseA = null;
    this.notifier();
  }
}
