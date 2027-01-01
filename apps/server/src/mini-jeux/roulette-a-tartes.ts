// Mini-jeu « La roulette à tartes » : un canon au milieu de la table, chargé de tartes et de confettis dans le désordre.
// À son tour, on vise quelqu’un ou soi-même. Contrat : docs/mini-jeux/README.md. Critères : docs/mini-jeux/normes.md.
//
// Un tir = le choix (le joueur actif vise, tous les autres parient), le canon qui tourne, le verdict. Se viser et tomber
// sur des confettis : on rejoue, et chaque confettis de suite rapporte plus que le précédent. Dernier en jeu : gagnant.
// Deux manches. La première fait un tour de table, et le plus de vies l’emporte ; elle s’arrête plus tôt s’il ne reste
// qu’une personne, si la table est lente ou, à six et plus, si l’heure avance. Puis la « Dernière fournée » : tout le monde
// revient avec une vie, tout compte double, et on joue jusqu’au dernier en jeu ; le canon y déborde de crème selon le temps déjà pris.
// À l’entraînement : un seul canon de quatre projectiles, et la télé dit quoi faire à chaque tir.
// Points : survivre à chaque élimination, les tartes données, le culot, les paris. Phrases : roulette-a-tartes-phrases.ts.
import {
  ID_ROULETTE_A_TARTES,
  ROULETTE_GADGETS_MAX,
  ROULETTE_PARIS_POUR_REVENIR,
  ROULETTE_VIES,
  type GadgetRoulette,
  type IssueMiniJeu,
  type JoueurRoulette,
  type MancheRoulette,
  type MessageRoulette,
  type ProjectileRoulette,
  type VerdictRoulette,
  type VueTeleRoulette,
  type VueTelephoneRoulette,
} from "@blink/shared";
import type { BotMiniJeu, ContexteMiniJeu, IdJoueur, InstanceMiniJeu, MinuteurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { issueDuClassement } from "./classement.js";
import { ACTION_MIN_MS, derniereManche } from "./manches.js";
import { botRoulette, type ReponseRoulette } from "./roulette-a-tartes-bot.js";
import { creerBonimenteur, ETAPES_ESSAI, type InstantRoulette } from "./roulette-a-tartes-phrases.js";
import { S } from "./schema.js";

const REGLE = "Vise un joueur, ou toi-même pour rejouer\u00a0: une tarte coûte une vie, les confettis font rire la table.";
const RAPPEL = "Compte les tartes, choisis ta cible et parie sur chaque tir.";
const DEPARTAGE = "À égalité\u00a0: le moins de tartes reçues, puis le plus de paris justes.";
const PERSONNE_N_A_MARQUE = "Personne n’a marqué de point\u00a0: rangs tirés au sort.";
const TROP_TARD = "Trop tard, la partie a avancé.";
const PAS_TON_TOUR = "Ce n’est pas ton tour de viser.";
const PLUS_LE_TEMPS = "Plus le temps, vise quelqu’un\u00a0!";

/** Le garde-fou du moteur : une table où personne ne touche son téléphone finit quand même d’elle-même avant. */
const DUREE_JEU_S = 720;
/** Heure visée selon la table : 2 min 20 s à trois joueurs, 2 min 50 s à quatre, 4 min 35 s à huit, 5 min 30 s à dix. Un jeu nerveux, pas une soirée. */
const viseeMs = (n: number): number => 60_000 + 27_000 * n;
/** Jusqu’à autant de joueurs, la première manche fait son tour de table entier, quitte à dépasser un peu l’heure visée. */
const PETITE_TABLE = 5;
const PATIENCE_MS = 60_000;
/** Une seule vie à la Dernière fournée : un sprint, où chaque tarte sort quelqu’un. */
const VIES_FOURNEE = 1;
const GADGETS: readonly GadgetRoulette[] = ["loupe", "serviette", "gouteur", "double_creme", "ficelle"];

/** Durées en ms, pour une phase entière. Dans une phase raccourcie par un essai, elles raccourcissent d’autant. */
const D = {
  charge: 4_000,
  chargeParProjectile: 100,
  /** Viser, avant comme après un gadget. */
  choix: ACTION_MIN_MS,
  /** La cible est choisie : ceux qui n’ont pas encore parié ont ce temps, compte à rebours à l’écran. */
  grace: 10_000,
  /** Le premier gadget depuis l’ouverture des paris, puis les suivants : la table attend, ils s’enchaînent. */
  gadgets: [2_600, 1_700, 1_500],
  tir: 3_200,
  verdict: 3_200,
  /** Une élimination ou un retour. */
  grandVerdict: 3_900,
  manche: 4_200,
  /** La partie s’arrête d’elle-même ce temps avant la fin imposée par le moteur. */
  avance: 5_000,
  /**
   * Quand une manche en appelle une autre, tir, verdict, écran de manche et charge se suivent sans aucun geste possible :
   * plus courts, ils tiennent dans les 15 s d’attente au plus (critère `rythme`).
   */
  enchaine: { tir: 2_800, verdict: 3_700, manche: 3_800, charge: 4_500 },
  /**
   * Un gadget sorti une fois les paris posés allonge cette attente. Tout ce qui suit se resserre alors pour tenir dans
   * `suite`, comptée depuis les paris, sans descendre sous ces temps de lecture. `suitePleine` : la plus longue suite sans gadget.
   */
  suite: 14_000,
  suitePleine: 14_800,
  auMoins: { tir: 2_500, verdict: 2_900, manche: 2_600, charge: 3_300 },
} as const;
/** L’entraînement : quatre projectiles, deux de chaque. Un tir ne commence que s’il reste au moins `choix` pour viser. */
const ESSAI = { canon: ["tarte", "tarte", "confettis", "confettis"], choix: 12_000 } as const satisfies { canon: readonly ProjectileRoulette[]; choix: number };
/** Ce qu’il faut garder, une fois la cible choisie, pour le tir et le verdict ; puis pour l’écran de fin de manche. */
const APRES_CHOIX_MS = D.tir + D.grandVerdict + 500;
/** On n’attend plus les paris de qui en a laissé passer autant de suite. Un pari, et on l’attend de nouveau. */
const SILENCES_MAX = 2;

/** Points. Tout est doublé à la Dernière fournée. Dosés sur 200 parties : voir la fiche. */
const P = {
  /** Pari juste : le premier, puis un peu plus à chaque pari juste de suite, jusqu’au plafond. */
  pari: 20,
  pariDeSuite: 30,
  pariMax: 170,
  /** Par vie enlevée à quelqu’un d’autre. */
  tarte: 100,
  /** Confettis sur soi : le premier, puis autant de plus à chaque confettis de suite, jusqu’au plafond. */
  courage: 100,
  courageMax: 300,
  /** À se partager entre les éliminations d’une manche : qui les voit toutes de sa chaise touche le tout. */
  survie: 300,
  gagnant: 60,
} as const;

interface Joueur {
  id: IdJoueur;
  vies: number;
  points: number;
  gadgets: GadgetRoulette[];
  ficele: boolean;
  /** Tartes reçues dans la manche. */
  tartes: number;
  serie: number;
  /** Paris justes de suite, en jeu ou non : ils rapportent de plus en plus. */
  flair: number;
  dejaRevenu: boolean;
  /** Tours manqués de suite, joueur parti. */
  absences: number;
  /** Tirs de suite sans parier. */
  silences: number;
  /** A visé ou parié dans la manche : sans un geste, survivre ne rapporte rien. */
  agi: boolean;
  /** Points gagnés dans la manche. */
  gainManche: number;
  recues: number;
  donnees: number;
  parisJustes: number;
}

type Mode = Extract<VueTeleRoulette, { etape: "jeu" }>["mode"];
type Etape = "intro" | "jeu" | "manche" | "fini";

export const rouletteATartes: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    absent: "dernier",
    id: ID_ROULETTE_A_TARTES,
    nom: { fr: "La roulette à tartes" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 10,
    manches: 2,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: DEPARTAGE },
    besoins: [],
    contenuRenouvelable: true,
    etiquettes: ["bluff", "humour"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    const ids = ctx.joueurs.map((x) => x.id);
    const maintenant = (): number => ctx.horloge.maintenant();
    const petiteTable = ids.length <= PETITE_TABLE;
    /** La Dernière fournée finit net à grande table : chacun vient d’y revenir, on n’en revient pas deux fois. */
    const retoursOuverts = (): boolean => !estFournee() || ids.length <= 4;
    const survie = Math.round(P.survie / Math.max(1, ids.length - 1) / 5) * 5;

    const joueurs = new Map<IdJoueur, Joueur>(
      ids.map((id) => [id, { id, vies: ROULETTE_VIES, points: 0, gadgets: [], ficele: false, tartes: 0, serie: 0, flair: 0, dejaRevenu: false, absences: 0, silences: 0, agi: false, gainManche: 0, recues: 0, donnees: 0, parisJustes: 0 }]),
    );
    const j = (id: IdJoueur): Joueur => joueurs.get(id) as Joueur;
    const tous = [...joueurs.values()];
    const enJeu = (): Joueur[] => tous.filter((x) => x.vies > 0);
    const pseudo = (id: IdJoueur | null): string => ctx.joueurs.find((x) => x.id === id)?.pseudo ?? "";

    let etape: Etape = "intro";
    /** 1 dans une vraie partie ; moins dans une phase raccourcie. */
    let echelle = 1;
    /** Dernière heure à laquelle la partie finit d’elle-même, un peu avant celle du moteur. */
    let limiteA = 0;
    /** L’heure de fin visée : le canon se remplit de crème pour y arriver. */
    let viseA = 0;
    let minuteur: MinuteurMiniJeu | null = null;

    let manche: MancheRoulette = { numero: 0, titre: "" };
    let viesMax = ROULETTE_VIES;
    /** Qui a commencé la manche, et combien de fois la manivelle est repassée par sa place. */
    let premierId: IdJoueur = ids[0] as IdJoueur;
    let toursFaits = 0;
    /** Décidé au départ d’un tir : la table est lente, la première manche s’arrête après lui. */
    let lente = false;
    /** Ordre de sortie de la manche : le dernier est sorti le plus tard. */
    let sorties: IdJoueur[] = [];

    let mode: Mode = "charge";
    let coup = 0;
    /** Premier coup du projectile en cours : un message parti juste avant un gadget compte encore. */
    let coupMin = 0;
    let finA = 0;
    let dureeMs = 0;
    let phrase = "";
    let canon: ProjectileRoulette[] = [];
    let charges = 0;
    let actifId: IdJoueur = ids[0] as IdJoueur;
    let choix: { cible: IdJoueur; retard: boolean } | null = null;
    /** Décidé à l’ouverture du choix, pour toute sa durée : le téléphone et le serveur disent la même chose. */
    let gadgetsPermis = true;
    let cibleId: IdJoueur | null = null;
    let tourDepuis = 0;
    /** Temps pris par les gadgets depuis l’ouverture des paris, et leur nombre. */
    let tempsGadgets = 0;
    let gadgetsSortis = 0;
    /** Décidé au départ du tir : s’il finit la manche, une autre suit. */
    let enchaine = false;
    let gadget: { type: GadgetRoulette; victimeId: IdJoueur | null; montre: ProjectileRoulette | null } | null = null;
    let doubleCreme = false;
    /** Qui a regardé le prochain projectile à la loupe. */
    let loupeDe: IdJoueur | null = null;
    /** Confettis sur soi, de suite, pour le joueur actif. */
    let culot = 0;
    let paris = new Map<IdJoueur, ProjectileRoulette>();
    let verdict: VerdictRoulette | null = null;
    let finManche: Extract<VueTeleRoulette, { etape: "manche" }> | null = null;
    /** Durée constatée d’un tir à cette table, du choix à la fin du verdict : combien en tient-il encore ? */
    let allureMs = 15_000;

    let classement: IdJoueur[] = ids;
    let issue: IssueMiniJeu = { gagnant: false, departage: PERSONNE_N_A_MARQUE };

    const melanger = <T,>(liste: readonly T[]): T[] => {
      const copie = [...liste];
      for (let i = copie.length - 1; i > 0; i--) {
        const k = ctx.alea.entier(0, i);
        [copie[i], copie[k]] = [copie[k] as T, copie[i] as T];
      }
      return copie;
    };
    const borner = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));
    const dire = creerBonimenteur(melanger);
    /** La première réserve qui a encore une phrase. */
    const direUn = (a: IdJoueur, c: IdJoueur | null, ...instants: InstantRoulette[]): string => {
      for (const i of instants) {
        const p = dire(i, pseudo(a), pseudo(c));
        if (p) return p;
      }
      return "";
    };

    // ─── Vues ─────────────────────────────────────────────────────────────────────────────────────────────────────
    const estFournee = (): boolean => manche.numero > 1;
    const facteur = (): number => (estFournee() ? 2 : 1);
    /** Les confettis sur soi rapportent de plus en plus, tant qu’on enchaîne. */
    const gainSoi = (id: IdJoueur): number => Math.min(P.courageMax, P.courage * ((id === actifId ? culot : 0) + 1)) * facteur();

    const ligne = (x: Joueur): JoueurRoulette => ({
      joueurId: x.id,
      vies: x.vies,
      viesMax,
      points: x.points,
      gadgets: [...x.gadgets],
      ficele: x.ficele,
      tartes: x.tartes,
      serie: x.vies > 0 || x.dejaRevenu || !retoursOuverts() ? null : Math.min(x.serie, ROULETTE_PARIS_POUR_REVENIR),
    });
    /** Ce que la télé et les téléphones disent pareil. L’ordre du canon n’y est jamais. */
    const commun = () => ({ etape: "jeu" as const, mode, manche, coup, actifId, cibleChoisie: mode === "choix" && choix !== null, joueurs: tous.map(ligne), cibleId, gadget, doubleCreme, verdict, finA, dureeMs });
    /** Le tir attend-il le pari de cette personne ? */
    const attendu = (id: IdJoueur): boolean => id !== actifId && (paris.has(id) || j(id).silences < SILENCES_MAX);
    const parisOuverts = (): boolean => etape === "jeu" && (mode === "choix" || (mode === "gadget" && gadget?.type !== "gouteur"));

    const afficherTele = (): void => {
      if (etape === "manche" && finManche) return ctx.tele.afficher(finManche);
      if (etape !== "jeu") return;
      const tartes = canon.filter((p) => p === "tarte").length;
      const vue: VueTeleRoulette = {
        ...commun(),
        charge: mode === "charge" ? { tartes, confettis: canon.length - tartes } : null,
        restants: canon.length,
        parieurs: [...paris.keys()],
        attendus: [...ctx.presents()].filter(attendu).length,
        phrase,
      };
      ctx.tele.afficher(vue);
    };

    const vueTelephone = (id: IdJoueur): VueTelephoneRoulette | null => {
      if (etape === "manche" && finManche) {
        const { gagnantId, gains, derniere } = finManche;
        const ordre = [gagnantId, ...[...sorties].reverse().filter((x) => x !== gagnantId)];
        return { etape: "manche", manche, place: ordre.indexOf(id) + 1, gain: gains.find((g) => g.joueurId === id)?.gain ?? 0, points: j(id).points, derniere };
      }
      if (etape !== "jeu") return null;
      const aMoi = mode === "choix" && id === actifId && choix === null;
      const rang = ids.indexOf(id);
      return {
        ...commun(),
        moi: ligne(j(id)),
        aMoi,
        cibles: aMoi ? [...ids.slice(rang + 1), ...ids.slice(0, rang), id].filter((x) => j(x).vies > 0) : [],
        vu: loupeDe === id ? (canon[0] ?? null) : null,
        pari: paris.get(id) ?? null,
        peutParier: parisOuverts() && id !== actifId,
        gain: mode === "verdict" ? (verdict?.gains.find((g) => g.joueurId === id)?.gain ?? 0) : 0,
        gainSoi: gainSoi(id),
        gadgetsPermis,
      };
    };
    const afficherTelephone = (id: IdJoueur): void => {
      const vue = vueTelephone(id);
      if (vue) ctx.telephone(id).afficher(vue);
    };
    const afficherTout = (): void => {
      afficherTele();
      ids.forEach(afficherTelephone);
    };

    // ─── Temps ────────────────────────────────────────────────────────────────────────────────────────────────────
    const programmer = (ms: number, suite: () => void): void => {
      minuteur?.annuler();
      minuteur = ctx.horloge.apres(Math.max(1, Math.round(ms)), suite);
    };
    /** Nouvel instant de la partie : un numéro de plus, une durée, et ce qui vient après. */
    const instant = (m: Mode, ms: number, suite: () => void): void => {
      mode = m;
      coup++;
      dureeMs = Math.round(ms);
      finA = maintenant() + dureeMs;
      programmer(dureeMs, suite);
    };

    /** Ce que durerait une Dernière fournée à `n` joueurs, à l’allure de cette table, écran de fin compris. */
    const dureeFournee = (n: number): number => {
      const tirs = ((n - 1) * VIES_FOURNEE) / (ids.length >= 6 ? 0.8 : 0.7) + 1;
      return tirs * allureMs + (Math.ceil(tirs / 6) * (D.charge + 700) + D.manche) * echelle;
    };
    /** L’heure à laquelle la première manche doit laisser la place. */
    const heureDeFournee = (): number => viseA - dureeFournee(borner(ctx.presents().size, 2, ids.length)) + (petiteTable ? PATIENCE_MS * echelle : 0);
    const chargeMs = (): number => (canon.length === 0 ? D.charge + D.chargeParProjectile * 8 : 0);
    /** Reste-t-il la place d’un tir entier, temps de viser compris, avant la fin ? */
    const placePourTir = (): boolean => limiteA - maintenant() >= (chargeMs() + (ctx.entrainement ? ESSAI.choix : D.choix + D.manche) + APRES_CHOIX_MS) * echelle;
    /** Un gadget redonne tout le temps de viser : il faut qu’il y en ait encore, même sorti au dernier moment. */
    const placePourGadget = (a: number): boolean => limiteA - a >= ((D.gadgets[0] ?? 0) + (ctx.entrainement ? ESSAI.choix : D.choix + D.manche) + APRES_CHOIX_MS) * echelle;

    // ─── Manches ──────────────────────────────────────────────────────────────────────────────────────────────────
    /** Avec une seule vie, rendre une vie ou en enlever deux ne sert à rien. */
    const sertEncore = (g: GadgetRoulette): boolean => viesMax > 1 || (g !== "serviette" && g !== "double_creme");
    const remettreEnJeu = (vies: number): void => {
      viesMax = vies;
      for (const x of tous) {
        Object.assign(x, { vies, tartes: 0, ficele: false, serie: 0, agi: false, gainManche: 0 });
        x.gadgets = x.gadgets.filter(sertEncore);
      }
      sorties = [];
      canon = [];
      doubleCreme = false;
      culot = 0;
      premierId = actifId;
      toursFaits = 0;
      lente = false;
    };

    const commencerManche = (): void => {
      if (ctx.presents().size === 0) return finir();
      if (manche.numero > 0) {
        manche = { numero: manche.numero + 1, titre: "Dernière fournée" };
        remettreEnJeu(VIES_FOURNEE);
        return charger("fournee", true);
      }
      manche = { numero: 1, titre: ctx.entrainement ? "Essai" : petiteTable ? "Un tour de table" : "Manche 1" };
      actifId = ctx.alea.choisir(ids.filter((id) => ctx.presents().has(id)));
      remettreEnJeu(ROULETTE_VIES);
      charger("charge");
    };

    const terminerManche = (): void => {
      // L’essai s’arrête net : on a vu un canon entier, la vraie partie attend.
      if (ctx.entrainement) return finir();
      const [gagnant = j(sorties.at(-1) ?? actifId), ...autres] = enJeu().sort((a, b) => b.vies - a.vies || b.points - a.points);
      if (gagnant.agi) gagner(gagnant, P.gagnant * facteur());
      sorties.push(...autres.reverse().map((x) => x.id));
      if (!estFournee()) manche = { ...manche, titre: "Manche 1" };
      etape = "manche";
      canon = [];
      const derniere = derniereManche(ctx, manche.numero) || limiteA - maintenant() < (D.manche + chargeMs() + D.choix + APRES_CHOIX_MS + D.manche) * echelle;
      // Trop de gadgets ont déjà fait attendre : le verdict a dit qui sort, on recharge tout de suite.
      if (!derniere && gadgetsSortis > 1) return commencerManche();
      dureeMs = Math.round(serrer("manche", derniere ? D.manche : D.enchaine.manche));
      finA = maintenant() + dureeMs;
      finManche = {
        etape: "manche",
        manche,
        gagnantId: gagnant.id,
        joueurs: tous.map(ligne),
        gains: tous.filter((x) => x.gainManche > 0).sort((a, b) => b.gainManche - a.gainManche).map((x) => ({ joueurId: x.id, gain: x.gainManche })),
        derniere,
        finA,
        dureeMs,
      };
      afficherTout();
      programmer(dureeMs, derniere ? finir : commencerManche);
    };

    const finir = (): void => {
      etape = "fini";
      minuteur?.annuler();
      ctx.signaler.jeuTermine();
    };

    // ─── Charge ───────────────────────────────────────────────────────────────────────────────────────────────────
    /** Combien de projectiles, et combien de tartes ? Au moins une tarte et un confettis. */
    const composer = (): ProjectileRoulette[] => {
      if (ctx.entrainement) return melanger(ESSAI.canon);
      let taille = ctx.alea.entier(4, charges === 0 ? 6 : ids.length >= 6 ? 8 : 7);
      let part = (ids.length >= 6 ? 0.52 : 0.45) + ctx.alea.suivant() * 0.14;
      if (estFournee()) {
        // De quoi finir à l’heure visée : le canon déborde d’autant plus que le temps presse.
        const viesATomber = enJeu().reduce((somme, x) => somme + x.vies, 0) - 1;
        const tirs = Math.max(1, (viseA - D.manche * echelle - maintenant()) / allureMs);
        part = borner(viesATomber / tirs, 0.6, 0.86);
        taille = borner(Math.round(viesATomber / part) + 1, 3, 8);
      }
      const tartes = borner(Math.round(taille * part), 1, taille - 1);
      return melanger(Array.from({ length: taille }, (_, i): ProjectileRoulette => (i < tartes ? "tarte" : "confettis")));
    };

    /** Un gadget de plus pour chaque joueur en jeu, jamais deux fois le même en main. */
    const distribuer = (): void => {
      for (const x of enJeu()) {
        const permis = GADGETS.filter((g) => sertEncore(g) && !x.gadgets.includes(g));
        if (x.gadgets.length < ROULETTE_GADGETS_MAX && permis.length > 0) x.gadgets.push(ctx.alea.choisir(permis));
      }
    };

    const oublierLeTir = (): void => {
      choix = null;
      cibleId = null;
      gadget = null;
      verdict = null;
    };

    const charger = (quoi: InstantRoulette, enchaine = false): void => {
      etape = "jeu";
      canon = composer();
      charges++;
      // Au sprint final, on joue avec ce qu’il reste en main : des gadgets neufs à chaque charge le feraient traîner.
      if (!estFournee()) distribuer();
      oublierLeTir();
      loupeDe = null;
      paris = new Map();
      phrase = ctx.entrainement ? ETAPES_ESSAI.charge : direUn(actifId, null, quoi, "charge");
      instant("charge", serrer("charge", enchaine ? D.enchaine.charge : D.charge + D.chargeParProjectile * canon.length), commencerTour);
      coupMin = coup + 1;
      afficherTout();
    };

    // ─── Tour ─────────────────────────────────────────────────────────────────────────────────────────────────────
    /** Un temps de mise en scène, resserré si des gadgets ont déjà fait attendre la table. Leur nombre est public : ça ne trahit rien. */
    const serrer = (quoi: keyof typeof D.auMoins, ms: number): number =>
      (tempsGadgets === 0 ? ms : Math.min(ms, Math.max(D.auMoins[quoi], (ms * (D.suite - tempsGadgets)) / D.suitePleine))) * echelle;

    /** Le prochain joueur en jeu, dans l’ordre du cercle ; `sorti` n’y est plus. */
    const suivant = (id: IdJoueur, sorti: IdJoueur | null = null): IdJoueur => {
      const i = ids.indexOf(id);
      return [...ids.slice(i + 1), ...ids.slice(0, i + 1)].find((x) => j(x).vies > 0 && x !== sorti) ?? id;
    };

    /** Cette place, comptée depuis celle qui a commencé la manche. */
    const rang = (id: IdJoueur): number => (ids.indexOf(id) - ids.indexOf(premierId) + ids.length) % ids.length;
    const boucle = (de: IdJoueur, vers: IdJoueur): boolean => rang(vers) <= rang(de);
    /** Tours de table bouclés quand la manivelle aura trouvé quelqu’un, une fois sautés ceux en ficelle ou partis. */
    const toursApres = (sorti: IdJoueur | null): number => {
      let id = actifId;
      let tours = toursFaits;
      for (let i = 0; i < ids.length; i++) {
        const vers = suivant(id, sorti);
        if (boucle(id, vers)) tours++;
        id = vers;
        if (!j(id).ficele && ctx.presents().has(id)) break;
      }
      return tours;
    };
    /** La manivelle passe à la place suivante. */
    const passerLaMain = (): void => {
      if (boucle(actifId, suivant(actifId))) toursFaits++;
      actifId = suivant(actifId);
    };
    /** La première manche a fait son temps : un tour de table, ou une table si lente que la suite attend. */
    const tableFaite = (tours: number): boolean => !estFournee() && !ctx.entrainement && (tours >= 1 || lente);

    const sortir = (x: Joueur): void => {
      Object.assign(x, { vies: 0, ficele: false, serie: 0 });
      sorties.push(x.id);
    };

    /** Saute les joueurs ficelés ou partis, et rend la phrase qui le dit. Absent deux tours de suite : hors de la manche. */
    const trouverActif = (): string => {
      let dit = "";
      while (enJeu().length > 1) {
        const x = j(actifId);
        if (x.vies > 0 && !x.ficele && ctx.presents().has(x.id)) break;
        if (x.vies > 0 && x.ficele) {
          x.ficele = false;
          dit = dire("passeFicelle", "", pseudo(x.id)) || dit;
        } else if (x.vies > 0) {
          x.absences++;
          if (x.absences >= 2) sortir(x);
          dit = dire(x.vies > 0 ? "passeAbsent" : "absentSort", "", pseudo(x.id)) || dit;
        }
        culot = 0;
        passerLaMain();
      }
      return dit;
    };

    const commencerTour = (): void => {
      if (ctx.presents().size === 0) return finir();
      oublierLeTir();
      const passe = trouverActif();
      // Un seul joueur en jeu, ou plus la place d’un tir entier avant la fin imposée : la manche s’arrête là.
      if (enJeu().length <= 1 || !placePourTir()) return terminerManche();
      if (ctx.entrainement && canon.length === 0) return finir();
      // Des confettis sur soi donnent toujours leur tour de plus.
      if (culot === 0 && tableFaite(toursFaits)) return terminerManche();
      if (canon.length === 0) return charger("charge");
      j(actifId).absences = 0;
      paris.delete(actifId);
      tourDepuis = maintenant();
      tempsGadgets = 0;
      gadgetsSortis = 0;
      phrase = passe || (ctx.entrainement ? etapeEssai() : direUn(actifId, null, ...(canon.length === 1 ? (["dernier", "menace"] as const) : (["menace"] as const))));
      ouvrirChoix();
    };

    /** L’essai explique un geste par tir. */
    const etapeEssai = (): string => (ETAPES_ESSAI.tirs[ESSAI.canon.length - canon.length] ?? "").replaceAll("{a}", () => pseudo(actifId));

    const ouvrirChoix = (): void => {
      gadget = null;
      // Un tir ne s’ouvre que s’il a toute sa place. L’essai, lui, tient en 90 s : ses derniers tirs ont moins de temps.
      const ms = ctx.entrainement ? Math.min(D.choix * echelle, limiteA - maintenant() - APRES_CHOIX_MS * echelle) : D.choix * echelle;
      // À l’essai, qui prend tout le temps de viser, `sortirGadget` revérifie.
      gadgetsPermis = placePourGadget(maintenant() + (ctx.entrainement ? ESSAI.choix : ms));
      instant("choix", ms, () => {
        choix ??= { cible: actifId, retard: true };
        tirer();
      });
      afficherTout();
    };

    /** La cible est choisie : on n’attend plus que les paris de ceux qui sont là. */
    const verifierChoix = (): void => {
      if (etape !== "jeu" || mode !== "choix" || !choix) return;
      if ([...ctx.presents()].every((id) => !attendu(id) || paris.has(id))) tirer();
    };

    // ─── Tir ──────────────────────────────────────────────────────────────────────────────────────────────────────
    /** Ce tir peut-il finir la première manche ? Chacun peut le calculer à table : ça ne trahit rien. */
    const peutEnchainer = (): boolean => {
      if (estFournee() || ctx.entrainement || !cibleId) return false;
      const touchee = j(cibleId).vies <= (doubleCreme ? 2 : 1);
      return (touchee && enJeu().length <= 2) || tableFaite(Math.max(toursApres(null), touchee ? toursApres(cibleId) : 0));
    };

    const tirer = (): void => {
      if (!choix) return;
      // Personne ne sort pendant le choix ; si ça arrivait, le canon revient vers celui qui le tient.
      cibleId = j(choix.cible).vies > 0 ? choix.cible : actifId;
      for (const x of tous) if (x.id !== actifId) x.silences = paris.has(x.id) ? 0 : x.silences + 1;
      phrase = direUn(actifId, null, "suspense");
      lente = maintenant() + (D.tir + D.grandVerdict) * echelle >= heureDeFournee();
      enchaine = peutEnchainer();
      instant("tir", serrer("tir", enchaine ? D.enchaine.tir : D.tir), resoudre);
      afficherTout();
    };

    const gagner = (x: Joueur, points: number): void => {
      x.points += points;
      x.gainManche += points;
    };

    /** Les paris du tir : points et séries. `cible` ne compte pas : éliminée à l’instant, sa série n’a pas commencé. */
    const compterParis = (projectile: ProjectileRoulette, cible: Joueur, noter: (x: Joueur, points: number) => void): VerdictRoulette["paris"] => {
      for (const x of tous) {
        const juste = paris.get(x.id) === projectile;
        if (juste) {
          x.parisJustes++;
          noter(x, Math.min(P.pariMax, P.pari + P.pariDeSuite * x.flair));
          x.flair++;
        } else if (paris.has(x.id)) x.flair = 0;
        // Trois tirs de suite : un tir sans parier remet à zéro. Arrivé à trois, on attend son retour sans plus rien risquer.
        if (x.vies === 0 && x !== cible && x.serie < ROULETTE_PARIS_POUR_REVENIR) x.serie = juste ? x.serie + 1 : 0;
      }
      return [...paris].map(([joueurId, pari]) => ({ joueurId, juste: pari === projectile }));
    };

    /** Un seul retour par tir ; un deuxième attend le verdict suivant. Le dernier au score passe d’abord. */
    const faireRevenir = (): Joueur | null => {
      if (!retoursOuverts()) return null;
      const prets = tous.filter((x) => x.vies === 0 && !x.dejaRevenu && x.serie >= ROULETTE_PARIS_POUR_REVENIR);
      const revenant = prets.sort((a, b) => a.points - b.points)[0];
      if (!revenant) return null;
      Object.assign(revenant, { vies: 1, serie: 0, dejaRevenu: true, tartes: 0, absences: 0 });
      sorties = sorties.filter((id) => id !== revenant.id);
      return revenant;
    };

    const resoudre = (): void => {
      const tireur = j(actifId);
      const cible = j(cibleId ?? actifId);
      const surSoi = tireur === cible;
      const retard = choix?.retard === true;
      const projectile = canon.shift() ?? "confettis";
      const degats = projectile === "tarte" ? Math.min(cible.vies, doubleCreme ? 2 : 1) : 0;
      const gains = new Map<IdJoueur, number>();
      const noter = (x: Joueur, points: number): void => void gains.set(x.id, (gains.get(x.id) ?? 0) + points * facteur());

      if (!retard) tireur.agi = true;
      // Le canon a choisi tout seul : ni culot, ni deuxième tour.
      const rejoue = projectile === "confettis" && surSoi && !retard;
      if (rejoue) noter(tireur, gainSoi(tireur.id) / facteur());
      if (degats > 0) {
        cible.vies -= degats;
        cible.tartes++;
        cible.recues++;
        if (!surSoi) {
          tireur.donnees++;
          noter(tireur, P.tarte * degats);
        }
      }
      const elimine = degats > 0 && cible.vies === 0;
      const detail = compterParis(projectile, cible, noter);
      if (elimine) {
        sortir(cible);
        for (const x of enJeu()) if (x.agi) noter(x, survie);
      }
      const revenant = faireRevenir();
      for (const [id, points] of gains) gagner(j(id), points);
      verdict = {
        projectile,
        tireurId: tireur.id,
        cibleId: cible.id,
        degats,
        elimine,
        rejoue,
        gains: [...gains].map(([joueurId, gain]) => ({ joueurId, gain })),
        paris: detail,
        revenantId: revenant?.id ?? null,
      };

      const quoi: InstantRoulette[] = [];
      if (revenant) quoi.push("retour");
      else if (elimine) quoi.push(...(!cible.dejaRevenu && retoursOuverts() && enJeu().length > 1 ? (["promesse"] as const) : []), "elimine");
      else if (retard) quoi.push("retard");
      if (!revenant) {
        if (rejoue) quoi.push("courage");
        else if (degats === 0) quoi.push("confettis");
        else quoi.push(...(degats === 2 ? (["double"] as const) : []), surSoi ? "tarteSoi" : "tarte");
      }
      phrase = direUn(tireur.id, revenant?.id ?? cible.id, ...quoi);
      culot = rejoue ? culot + 1 : 0;
      doubleCreme = false;
      loupeDe = null;

      const change = enchaine && (enJeu().length <= 1 || !rejoue);
      instant("verdict", serrer("verdict", change ? D.enchaine.verdict : elimine || revenant ? D.grandVerdict : D.verdict), () => {
        allureMs += (maintenant() - tourDepuis - allureMs) * 0.25;
        paris = new Map();
        coupMin = coup + 1;
        if (!rejoue) passerLaMain();
        commencerTour();
      });
      afficherTout();
    };

    // ─── Gadgets ──────────────────────────────────────────────────────────────────────────────────────────────────
    const refusGadget = (x: Joueur, type: GadgetRoulette, victime: Joueur | undefined): string | null => {
      if (!x.gadgets.includes(type)) return "Tu n’as pas ce gadget.";
      if (type === "serviette" && x.vies >= viesMax) return "Toutes tes vies sont déjà là.";
      if (type === "loupe" && loupeDe === x.id) return "Tu as déjà regardé ce projectile.";
      if (type === "double_creme" && doubleCreme) return "Le canon déborde déjà de crème.";
      if (type !== "ficelle") return null;
      if (!victime || victime === x || victime.vies === 0) return "Choisis qui ficeler, parmi les joueurs en jeu.";
      return victime.ficele ? "Ce joueur est déjà en ficelle." : null;
    };

    const utiliser = (x: Joueur, type: GadgetRoulette, victime: Joueur | undefined): void => {
      x.gadgets.splice(x.gadgets.indexOf(type), 1);
      x.agi = true;
      let montre: ProjectileRoulette | null = null;
      let quoi: InstantRoulette;
      if (type === "gouteur") {
        montre = canon.shift() ?? null;
        quoi = montre === "tarte" ? "gouteurTarte" : "gouteurConfettis";
        loupeDe = null;
        // Les paris portaient sur ce qu’il vient d’avaler.
        paris = new Map();
      } else {
        quoi = type;
        if (type === "loupe") loupeDe = x.id;
        if (type === "serviette") x.vies = Math.min(viesMax, x.vies + 1);
        if (type === "double_creme") doubleCreme = true;
        if (type === "ficelle" && victime) victime.ficele = true;
      }
      const victimeId = type === "ficelle" ? (victime?.id ?? null) : null;
      gadget = { type, victimeId, montre };
      phrase = direUn(x.id, victimeId, quoi);
      const duree = D.gadgets[Math.min(gadgetsSortis, D.gadgets.length - 1)] as number;
      gadgetsSortis++;
      tempsGadgets += duree;
      instant("gadget", duree * echelle, () => {
        // Le goûteur a vidé le canon : on recharge, et c’est toujours à la même personne. Partie pendant son gadget, elle
        // passe son tour.
        if (canon.length === 0 || !ctx.presents().has(actifId)) return commencerTour();
        phrase = "";
        // Après le goûteur, tout le monde parie de nouveau : l’attente repart de zéro.
        if (type === "gouteur") {
          tempsGadgets = 0;
          gadgetsSortis = 0;
        }
        ouvrirChoix();
      });
      if (type === "gouteur") coupMin = coup + 1;
      afficherTout();
    };

    // ─── Messages ─────────────────────────────────────────────────────────────────────────────────────────────────
    const parier = (id: IdJoueur, pari: ProjectileRoulette): string | undefined => {
      if (id === actifId) return "C’est à toi de viser, pas de parier.";
      if (!parisOuverts()) return mode === "tir" || mode === "verdict" ? "Les paris sont fermés." : TROP_TARD;
      const avant = paris.get(id);
      if (avant === pari) return undefined;
      paris.set(id, pari);
      j(id).agi = true;
      afficherTelephone(id);
      if (!avant) afficherTele();
      verifierChoix();
      return undefined;
    };

    /** Raisons communes de refuser un geste du joueur actif. */
    const refusActif = (id: IdJoueur): string | null => {
      if (id !== actifId) return PAS_TON_TOUR;
      if (mode === "gadget") return "Un gadget à la fois.";
      if (mode !== "choix") return TROP_TARD;
      return choix ? "Ta cible est déjà choisie." : null;
    };

    const viser = (id: IdJoueur, cible: IdJoueur): string | undefined => {
      const refus = refusActif(id);
      if (refus) return refus;
      if (!joueurs.has(cible) || j(cible).vies === 0) return "Cette personne n’est plus en jeu.";
      choix = { cible, retard: false };
      const grace = D.grace * echelle;
      if (finA - maintenant() > grace) {
        dureeMs = Math.round(grace);
        finA = maintenant() + dureeMs;
        programmer(dureeMs, tirer);
      }
      verifierChoix();
      if (mode === "choix") afficherTout();
      return undefined;
    };

    const sortirGadget = (id: IdJoueur, type: GadgetRoulette, victime: unknown): string | undefined => {
      const v = typeof victime === "string" ? joueurs.get(victime) : undefined;
      const refus = refusActif(id) ?? refusGadget(j(id), type, v);
      if (refus) return refus;
      if (!gadgetsPermis || (ctx.entrainement && !placePourGadget(maintenant()))) return PLUS_LE_TEMPS;
      utiliser(j(id), type, v);
      return undefined;
    };

    return {
      demarrerIntro() {
        const vue = { etape: "intro" as const, regle: ctx.dejaJoue ? RAPPEL : REGLE };
        ctx.tele.afficher(vue satisfies VueTeleRoulette);
        for (const id of ids) ctx.telephone(id).afficher(vue satisfies VueTelephoneRoulette);
      },

      demarrerJeu() {
        const debut = maintenant();
        const finJeuA = ctx.finJeuA() ?? debut + DUREE_JEU_S * 1000;
        echelle = ctx.entrainement ? 1 : Math.min(1, (finJeuA - debut) / (DUREE_JEU_S * 1000));
        viseA = debut + viseeMs(ids.length) * echelle;
        limiteA = finJeuA - D.avance * echelle;
        allureMs *= echelle;
        commencerManche();
      },

      recevoir(id, message) {
        if (etape !== "jeu") return TROP_TARD;
        if (!joueurs.has(id)) return undefined;
        const recu = message as Partial<Record<"coup" | "cible" | "gadget" | "victime" | "pari", unknown>> | null;
        if (typeof recu !== "object" || recu === null || typeof recu.coup !== "number") return "Message invalide.";
        if (!(recu.coup >= coupMin && recu.coup <= coup)) return TROP_TARD;
        if (recu.pari === "tarte" || recu.pari === "confettis") return parier(id, recu.pari);
        if (GADGETS.includes(recu.gadget as GadgetRoulette)) return sortirGadget(id, recu.gadget as GadgetRoulette, recu.victime);
        if (typeof recu.cible === "string") return viser(id, recu.cible);
        return "Message invalide.";
      },

      joueurDeconnecte(id) {
        if (etape !== "jeu" && etape !== "manche") return;
        if (ctx.presents().size === 0) return finir();
        if (etape !== "jeu" || mode !== "choix") return;
        // Il tenait la manivelle : son tour passe. S’il avait déjà visé, son tir part.
        if (id === actifId && !choix) return commencerTour();
        verifierChoix();
      },

      joueurReconnecte(id) {
        if (!joueurs.has(id) || etape === "intro" || etape === "fini") return;
        Object.assign(j(id), { absences: 0, silences: 0 });
        afficherTelephone(id);
        afficherTele();
      },

      /** Le projectile qui vient, et ce qu’une mémoire parfaite saurait. Le bot n’en lit que ce qu’un joueur peut compter. */
      bonneReponse(): ReponseRoulette | undefined {
        if (etape !== "jeu" || canon.length === 0) return undefined;
        const tartes = canon.filter((p) => p === "tarte").length;
        return { projectile: canon[0] as ProjectileRoulette, ordre: canon.map((p) => (p === "tarte" ? "T" : "c")).join(""), tartes, confettis: canon.length - tartes, actifId };
      },

      terminer(): ResultatMiniJeu {
        etape = "fini";
        minuteur?.annuler();
        const points = new Map(tous.map((x) => [x.id, x.points]));
        classement = ctx.classer(points, (a, b) => j(a).recues - j(b).recues || j(b).parisJustes - j(a).parisJustes);
        issue = issueDuClassement(points, ids.length, { regle: DEPARTAGE, personne: PERSONNE_N_A_MARQUE });
        const patissier = [...tous].sort((a, b) => b.donnees - a.donnees)[0];
        const nez = [...tous].sort((a, b) => b.parisJustes - a.parisJustes)[0];
        return {
          classement,
          stats: Object.fromEntries(tous.map((x) => [x.id, { points: x.points, tartesDonnees: x.donnees, tartesRecues: x.recues, parisJustes: x.parisJustes }])),
          faitsMarquants: [
            ...(patissier && patissier.donnees > 1 ? [`${pseudo(patissier.id)} a servi ${patissier.donnees} tartes à la table.`] : []),
            ...(nez && nez.parisJustes > 1 ? [`${pseudo(nez.id)} a deviné ${nez.parisJustes} tirs.`] : []),
          ],
        };
      },

      demarrerResultats() {
        const lignes = classement.map(j).map((x) => ({ joueurId: x.id, points: x.points, tartesRecues: x.recues, tartesDonnees: x.donnees, parisJustes: x.parisJustes }));
        const tele: VueTeleRoulette = { etape: "resultats", classement: lignes, issue };
        ctx.tele.afficher(tele);
        lignes.forEach(({ joueurId, ...reste }, i) => {
          const vue: VueTelephoneRoulette = { etape: "resultats", rang: i + 1, ...reste, issue };
          ctx.telephone(joueurId).afficher(vue);
        });
      },

      detruire() {
        etape = "fini";
        minuteur?.annuler();
      },
    };
  },

  messages: S.ou(
    S.objet({ coup: S.entier(1, 9_999), cible: S.chaine(64, 1) }),
    S.objet({ coup: S.entier(1, 9_999), gadget: S.enum(...GADGETS), victime: S.chaine(64, 1) }, { facultatifs: ["victime"] }),
    S.objet({ coup: S.entier(1, 9_999), pari: S.enum("tarte", "confettis") }),
  ),

  bot: botRoulette satisfies BotMiniJeu<VueTelephoneRoulette, MessageRoulette, ReponseRoulette>,
};
