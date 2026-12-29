// Mini-jeu « Ça va sauter » : la bombe passe de joueur en joueur, chacun doit trouver un mot qui contient ses lettres.
// Contrat : docs/mini-jeux/README.md. Critères de qualité : docs/mini-jeux/normes.md.
//
// Une seule partie, une seule vie. Mot trouvé, la bombe passe avec d’autres lettres. Elle saute : éliminé, et la place est
// jouée (le premier sauté est dernier). Le dernier debout gagne. À deux, un duel plus nerveux.
// La bombe chauffe, d’un joueur à l’autre, et ne refroidit jamais : avec le temps, à chaque mot (plus encore quand ils
// s’enchaînent), et de plus en plus vite chez qui sèche. Chaude à point, c’est le point de non-retour : la panique, jusqu’à
// l’explosion, quelques secondes plus tard ; ce délai est secret. Trouver un mot en pleine panique refile la bombe, rien de plus.
// Délai passé, celui qui la reçoit garde un temps minimum, mais ce temps rétrécit à chaque passage : une table aussi rapide
// soit-elle finit par sauter. Bombe après bombe, tout raccourcit et les lettres se corsent.
// Les écrans ne reçoivent que la tension, de 0 à 1, qui monte et ne redescend jamais (ca-va-sauter-tension.ts).
// Joueur parti : la bombe passe sans exploser ; toujours parti au troisième passage, il est éliminé.
// Entraînement : chacun un mot facile, sans éliminer personne, puis une explosion pour la montrer.
// Dictionnaire : ca-va-sauter-dico/ (Dicollecte, MPL 2.0). Bots : ca-va-sauter-bot.ts.
import {
  ID_CA_VA_SAUTER,
  SAUTER_MOT_MAX,
  SAUTER_PANIQUE,
  SAUTER_PREMIER_TOUR_MS,
  SAUTER_SOUFFLE_MS,
  SAUTER_TOUR_MIN_MS,
  type BombeSauter,
  type FaitSauter,
  type IssueMiniJeu,
  type RefusSauter,
  type SouffleSauter,
  type VueTeleCaVaSauter,
  type VueTelephoneCaVaSauter,
} from "@blink/shared";
import type { ContexteMiniJeu, IdJoueur, InstanceMiniJeu, MinuteurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { botCaVaSauter } from "./ca-va-sauter-bot.js";
import { chargerDictionnaire, courantsAvec, existe, LETTRES, motAvec } from "./ca-va-sauter-dico/index.js";
import { avantNonRetour, cadence, chauffe, tensionMontante, tensionPanique, tirerHumeur, type Combustion, type Humeur } from "./ca-va-sauter-tension.js";
import { issueDuClassement } from "./classement.js";
import { S } from "./schema.js";

const REGLE = "Une seule vie\u00a0: quand la bombe est chez toi, tape un mot qui contient ses lettres avant qu’elle saute.";
const RAPPEL = "Un mot avec les lettres de la bombe, et vite\u00a0: une seule vie.";
const DEPARTAGE = "À égalité\u00a0: le plus de mots trouvés, puis le mot le plus long.";
const PERSONNE = "Personne n’a sauté\u00a0: rangs tirés au sort.";
const PAS_TON_TOUR = "La bombe n’est pas chez toi.";
const TROP_VITE = "Pas si vite.";
const INVALIDE = "Message invalide.";
const ENCORE_DEBOUT = "Tu es encore en jeu\u00a0: garde ton souffle.";
const SOUFFLE_COURT = "Reprends ton souffle.";

/** Garde-fou du moteur. La partie finit d’elle-même bien avant (voir la fiche). */
const DUREE_JEU_S = 480;

/** Durées en ms, pour une phase entière. Dans une phase raccourcie par un essai, elles raccourcissent d’autant. */
const D = {
  depart: 3_000,
  duel: 2_800,
  /** Image figée 0,4 s, silence, champignon, cendres. */
  boum: 4_000,
  /** Joueur parti : la bombe attend chez lui, puis passe ; aux passages suivants, elle ne fait que ricocher. */
  absent: 2_000,
  ricochet: 800,
  tourMin: SAUTER_TOUR_MIN_MS,
  premierTour: SAUTER_PREMIER_TOUR_MS,
  /** Mèche brûlée et passages à toute vitesse : on ne descend pas sous ce temps… */
  tourPlancher: 1_800,
  /** … sauf chez une table si rapide que la bombe ne sauterait jamais : passé `retard`, il fond en autant de temps. */
  tourPlancherFinal: 300,
  /** Personne ne lit les lettres et ne tape un mot en moins de temps : c’est un programme. */
  lecture: 400,
  /** Trouvé plus vite que ça, le mot s’ajoute au combo. */
  combo: 5_000,
  /** Garder la bombe moins longtemps que ça ne la chauffe pas plus. */
  repit: 3_500,
  /** Passé le répit, le temps chez le même joueur qui suffit à la chauffer à point : première bombe, puis dernière. */
  secheresseDebut: 17_000,
  secheresseFin: 7_500,
  /** Du point de non-retour à l’explosion : tiré entre ces deux temps, à la première bombe puis à la dernière. */
  paniqueMinDebut: 7_000,
  paniqueMaxDebut: 13_000,
  paniqueMinFin: 5_000,
  paniqueMaxFin: 10_000,
  /** Mèche la plus courte. */
  mecheMin: 9_000,
  /** Ce qu’une bombe dépasse souvent, une fois passée l’heure de l’explosion. */
  retard: 8_000,
  /** Le moteur ne doit jamais couper la partie. */
  marge: 1_500,
  /** Un essai de l’entraînement, au plus ; ils se partagent `entrainement`. */
  essai: 14_000,
  entrainement: 73_500,
  /** Entraînement : la bombe revient chez le premier, brûlante, juste le temps de comprendre, et saute pour de faux. */
  demo: 2_500,
  souffle: SAUTER_SOUFFLE_MS - 250,
  pouls: 500,
  /** Entre deux vues de la même bombe : jamais plus de 7 par seconde et par écran. */
  debit: 150,
} as const;
/** Mèche moyenne d’une bombe, en ms, selon le nombre de joueurs au départ : 3, 4, 5, 6, 7, 8. Ce qui la chauffe, sans mot ni hésitation. */
const MECHE_MOYENNE = [66_000, 66_000, 60_000, 56_000, 54_000, 52_000] as const;
/** La première bombe dure plus que la moyenne, la dernière moins. */
const RESSERRE = 0.4;
/** Ce que chaque mot ajoute à la chaleur, en plus du temps qui passe ; et ce qu’y ajoute chaque mot du combo. */
const MOT_BRULE = 0.015;
const COMBO_BRULE = 0.007;
/** L’heure de l’explosion passée, le temps garanti perd un septième à chaque passage. */
const SURSIS = 0.86;
/** Tension de départ de la dernière bombe : le duel commence déjà inquiet. */
const FOND_FINAL = 0.34;
/** Au premier tour de table, elle ne saute pas : elle chauffe jusque-là, pas plus, et sécher ne coûte rien aux autres. */
const CHALEUR_FROIDE = 0.28;
/** Toujours parti à ce passage-là : éliminé. */
const ABSENCES_MAX = 2;
/** Part des suites de lettres, les plus faciles d’abord, réservée à qui reçoit la bombe pour la première fois. */
const FACILES = 0.2;
const ESSAI_FACILE = 0.1;

const EXEMPLES = [
  { lettres: "TRI", mot: "PATRIE" },
  { lettres: "CHA", mot: "CHAPEAU" },
  { lettres: "OIR", mot: "MIROIR" },
  { lettres: "LON", mot: "PANTALON" },
] as const;

interface Joueur {
  id: IdJoueur;
  /** Sa place finale, une fois éliminé. */
  place: number | null;
  /** Passages manqués de suite, parti. */
  absences: number;
  /** La bombe est déjà passée chez lui. */
  recue: boolean;
  mots: number;
  plusLong: string;
  sangFroid: number;
  souffles: number;
  dernierSouffleA: number;
}

type Etape = "intro" | "depart" | "tour" | "boum" | "fini";

const entre = (a: number, b: number, part: number): number => a + (b - a) * part;

export const caVaSauter: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    absent: "dernier",
    id: ID_CA_VA_SAUTER,
    nom: { fr: "Ça va sauter" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 8,
    manches: 1,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: DEPARTAGE },
    besoins: ["saisieTexte"],
    contenuRenouvelable: true,
    sourceContenu: "Dictionnaire Dicollecte (MPL 2.0), hors ligne.",
    etiquettes: ["mots", "rapidite"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    chargerDictionnaire();
    const ids = ctx.joueurs.map((j) => j.id);
    const maintenant = (): number => ctx.horloge.maintenant();
    const hasard = (): number => ctx.alea.suivant();
    /** L’ordre du cercle : tiré au sort une fois, il ne change plus. */
    const cercle = ctx.classer(new Map(ids.map((id) => [id, hasard()]))).map(
      (id): Joueur => ({ id, place: null, absences: 0, recue: false, mots: 0, plusLong: "", sangFroid: 0, souffles: 0, dernierSouffleA: 0 }),
    );
    const parId = new Map(cercle.map((j) => [j.id, j]));
    /** Combien de bombes doivent sauter pour qu’il n’en reste qu’un. */
    const explosions = Math.max(1, cercle.length - 1);

    let etape: Etape = "intro";
    let minuteur: MinuteurMiniJeu | null = null;
    let pouls: MinuteurMiniJeu | null = null;
    let finJeuA = 0;
    /** 1, ou moins dans une phase raccourcie par un essai. */
    let echelle = 1;
    const duree = (quoi: keyof typeof D): number => D[quoi] * echelle;

    let tour = 0;
    let actif: Joueur | null = null;
    let recueA = 0;
    /**
     * La bombe en cours, secrète : rien de tout ça ne part dans une vue. `chaleur` : à l’arrivée chez le joueur visé.
     * `nonRetourA` : l’heure du point de non-retour, prévue tant qu’elle est à venir (un mot trouvé la repousse), puis fixée.
     */
    let meche: (Combustion & { chaleur: number; nonRetourA: number; panique: number }) | null = null;
    /** Entraînement : le temps donné à cet essai. */
    let essaiMs = 0;
    /** Passages depuis que l’heure de l’explosion est passée. */
    let sursis = 0;
    /** Premier passage chez ce joueur : elle ne peut pas sauter. */
    let froide = false;
    /** Le tour où la bombe est froide : une coupure pendant ce tour ne la réchauffe pas. */
    let tourFroid = 0;
    let humeur: Humeur = tirerHumeur(hasard);
    let tensionVue = 0;
    let motsA: number[] = [];
    let combo = 0;
    let meilleurCombo = 0;
    let motsTotal = 0;

    let lettres = "";
    const lettresVues = new Set<string>();
    let frappe = "";
    let reponse = "";
    const dits = new Set<string>();
    let numeroFait = 0;
    let fait: FaitSauter | null = null;
    let souffle: SouffleSauter | null = null;
    /** Entraînement : les joueurs qui n’ont pas encore eu la bombe. */
    let aEssayer: Joueur[] = [];
    /** Entraînement : la bombe de démonstration est lancée, plus un mot ne la fait passer. */
    let demo = false;

    let classement: IdJoueur[] = [];
    let issue: IssueMiniJeu = { gagnant: false, departage: null };

    const debout = (): Joueur[] => cercle.filter((j) => j.place === null);
    const elimines = (): number => cercle.length - debout().length;
    const duel = (): boolean => !ctx.entrainement && debout().length === 2;
    const absent = (j: Joueur): boolean => !ctx.presents().has(j.id);
    /** De 0 (première bombe) à 1 (le duel). */
    const avancee = (): number => (explosions === 1 ? 1 : Math.min(1, elimines() / (explosions - 1)));
    const suivant = (de: Joueur): Joueur => {
      const depuis = cercle.indexOf(de);
      for (let i = 1; i < cercle.length; i++) {
        const j = cercle[(depuis + i) % cercle.length] as Joueur;
        if (j.place === null) return j;
      }
      return de;
    };
    const programmer = (ms: number, suite: () => void): void => {
      minuteur?.annuler();
      minuteur = ctx.horloge.apres(Math.max(0, Math.round(ms)), suite);
    };
    /** `Omit` sur une union perdrait les champs propres à chaque fait. */
    type SansNumero<T> = T extends unknown ? Omit<T, "n"> : never;
    const noter = (f: SansNumero<FaitSauter>): void => {
      fait = { ...f, n: ++numeroFait } as FaitSauter;
    };

    // ─── Vues ─────────────────────────────────────────────────────────────────────────────────────────────────────
    const enJeu = (): boolean => etape === "depart" || etape === "tour" || etape === "boum";

    const bombe = (): BombeSauter => ({
      mode: etape as BombeSauter["mode"],
      tour,
      actifId: actif?.id ?? null,
      lettres: etape === "depart" ? "" : lettres,
      frappe,
      fait,
      tension: tensionVue,
      combo: combo > 1 ? combo : 0,
      duel: duel(),
      entrainement: ctx.entrainement,
    });

    /** Combien de passages avant ce joueur : 0 s’il a la bombe, `null` s’il n’y touchera plus. */
    const passagesAvant = (j: Joueur): number | null => {
      if (j.place !== null || !actif) return null;
      if (ctx.entrainement) return j === actif && etape === "tour" ? 0 : aEssayer.includes(j) ? aEssayer.indexOf(j) + 1 : null;
      if (j === actif) return etape === "tour" ? 0 : etape === "depart" ? 1 : debout().length;
      let n = etape === "depart" ? 2 : 1;
      for (let k = suivant(actif); k !== j && n <= cercle.length + 1; k = suivant(k)) n++;
      return n;
    };

    /** Rien ne part deux fois : un écran qui a déjà cette vue n’a rien à redessiner. */
    const envoyees = new Map<string, string>();
    let derniereVueA = 0;
    let vueEnAttente: MinuteurMiniJeu | null = null;

    const montrer = (cible: "tele" | IdJoueur, vue: VueTeleCaVaSauter | VueTelephoneCaVaSauter): void => {
      const texte = JSON.stringify(vue);
      if (envoyees.get(cible) === texte) return;
      envoyees.set(cible, texte);
      (cible === "tele" ? ctx.tele : ctx.telephone(cible)).afficher(vue);
    };
    const afficherTele = (): void => {
      if (!enJeu()) return;
      montrer("tele", { etape: "jeu", ...bombe(), joueurs: cercle.map((j) => ({ joueurId: j.id, place: j.place, mots: j.mots })), souffle });
    };
    const afficherTelephone = (j: Joueur): void => {
      if (!enJeu()) return;
      const aMoi = etape === "tour" && actif === j;
      const b = bombe();
      montrer(j.id, {
        etape: "jeu",
        ...b,
        // Son téléphone tient sa propre frappe : la lui renvoyer ferait sauter le curseur.
        frappe: aMoi ? "" : b.frappe,
        aMoi,
        avantMoi: passagesAvant(j),
        place: j.place,
        mots: j.mots,
        debout: debout().length,
        souffles: j.souffles,
      });
    };
    const afficherTout = (): void => {
      vueEnAttente?.annuler();
      vueEnAttente = null;
      derniereVueA = maintenant();
      afficherTele();
      for (const j of cercle) afficherTelephone(j);
    };
    /** Frappe, souffle, tension : regroupés, pour ne jamais noyer un écran. */
    const rafraichir = (): void => {
      if (vueEnAttente) return;
      const dans = derniereVueA + D.debit - maintenant();
      if (dans <= 0) return afficherTout();
      vueEnAttente = ctx.horloge.apres(dans, afficherTout);
    };

    // ─── Tension ──────────────────────────────────────────────────────────────────────────────────────────────────
    /** La chaleur de la bombe en ce moment. Froide, elle s’arrête avant le point de non-retour. */
    const chaleurA = (t: number): number => {
      if (!meche) return 0;
      if (t >= meche.nonRetourA) return 1;
      if (froide) return Math.max(meche.chaleur, Math.min(CHALEUR_FROIDE, meche.chaleur + (t - recueA) / meche.meche));
      return Math.min(1, meche.chaleur + chauffe(t - recueA, meche));
    };
    const calculer = (): number => {
      const t = maintenant();
      if (ctx.entrainement) {
        // Chacun voit la bombe chauffer d’un cran de plus : la table découvre tous les paliers.
        const faits = cercle.length - aEssayer.length - (demo ? 0 : 1);
        return Math.min(0.95, Math.round((0.05 + (0.85 * (faits + Math.min(1, (t - recueA) / essaiMs))) / cercle.length) * 100) / 100);
      }
      if (meche && t >= meche.nonRetourA) return tensionPanique((t - meche.nonRetourA) / meche.panique, humeur);
      return tensionMontante(chaleurA(t), cadence(motsA.map((a) => (a - t) / echelle), 0), FOND_FINAL * avancee(), humeur);
    };
    /** Un cran, jamais dans l’autre sens : la cadence peut retomber, pas la peur. */
    const mesurer = (): void => {
      tensionVue = Math.max(tensionVue, calculer());
    };
    const battre = (): void => {
      pouls?.annuler();
      pouls = ctx.horloge.apres(duree("pouls"), () => {
        if (etape !== "tour") return;
        mesurer();
        rafraichir();
        battre();
      });
    };

    // ─── Lettres ──────────────────────────────────────────────────────────────────────────────────────────────────
    /** Un mot courant qui marche : la bonne réponse. Le serveur la garde pour lui jusqu’à l’explosion. */
    const choisirReponse = (): boolean => {
      const possibles = courantsAvec(lettres);
      const depart = ctx.alea.entier(0, Math.max(0, possibles.length - 1));
      for (let i = 0; i < possibles.length; i++) {
        const mot = possibles[(depart + i) % possibles.length] as string;
        if (dits.has(mot)) continue;
        reponse = mot;
        return true;
      }
      return false;
    };

    /** D’abord les suites de lettres les plus faciles, puis de plus en plus rares, bombe après bombe et mot après mot. */
    const nouvellesLettres = (pour: Joueur): void => {
      const ou = Math.min(1, Math.max((elimines() + 0.6 * (meche?.chaleur ?? 0)) / explosions, motsTotal / (12 * cercle.length)));
      const facile = ctx.entrainement ? ESSAI_FACILE : FACILES;
      const novice = ctx.entrainement || !pour.recue;
      const premier = novice ? 0 : Math.floor(LETTRES.length * 0.55 * ou);
      const dernier = Math.floor((LETTRES.length - 1) * (novice ? facile : 0.16 + 0.84 * ou));
      let trouve = false;
      for (let essai = 0; essai < 40 && !trouve; essai++) {
        const [choix] = LETTRES[ctx.alea.entier(premier, dernier)] as readonly [string, number];
        if (lettresVues.has(choix) && essai < 30) continue;
        lettres = choix;
        trouve = choisirReponse();
      }
      // Une table si rapide que les mots courants y sont tous passés : un mot plus rare fera l’affaire.
      if (!trouve) reponse = motAvec(lettres, dits, hasard()) ?? reponse;
      lettresVues.add(lettres);
    };

    // ─── Déroulement ──────────────────────────────────────────────────────────────────────────────────────────────
    const allumer = (): void => {
      const t = maintenant();
      const moyenne = (MECHE_MOYENNE[Math.min(cercle.length, 8) - 3] ?? MECHE_MOYENNE[0]) * echelle;
      const tiree = moyenne * entre(1 + RESSERRE, 1 - RESSERRE, avancee()) * (0.75 + 0.5 * hasard());
      // Une table très lente : les bombes restantes se partagent ce qui reste, pour que le moteur ne coupe jamais la partie.
      const restantes = debout().length - 1;
      const panique = entre(entre(duree("paniqueMinDebut"), duree("paniqueMinFin"), avancee()), entre(duree("paniqueMaxDebut"), duree("paniqueMaxFin"), avancee()), hasard());
      const auPlus = (finJeuA - duree("marge") - t) / restantes - duree("boum") - duree("retard") - panique;
      meche = {
        meche: Math.max(duree("mecheMin"), Math.min(tiree, auPlus)),
        repit: duree("repit"),
        secheresse: entre(duree("secheresseDebut"), duree("secheresseFin"), avancee()),
        chaleur: 0,
        nonRetourA: Infinity,
        panique,
      };
      recueA = t;
      humeur = tirerHumeur(hasard);
      sursis = 0;
      tensionVue = 0;
    };

    const eliminer = (j: Joueur): void => {
      j.place = debout().length;
    };

    const annoncer = (premier: Joueur, ms: number): void => {
      etape = "depart";
      actif = premier;
      frappe = "";
      tour++;
      tensionVue = 0;
      afficherTout();
      programmer(ms, () => donner(premier));
    };

    /** La bombe arrive chez ce joueur. */
    const donner = (vers: Joueur): void => {
      let j = vers;
      while (absent(j) && j.absences >= ABSENCES_MAX && debout().length > 1) {
        eliminer(j);
        noter({ type: "passe", joueurId: j.id, pourquoi: "absent", exemple: "" });
        meche = null;
        combo = 0;
        motsA = [];
        j = suivant(j);
        if (duel()) return annoncer(j, duree("duel"));
      }
      if (debout().length <= 1) return finir();
      if (!meche) allumer();
      retenir();
      nouvellesLettres(j);
      etape = "tour";
      actif = j;
      tour++;
      frappe = "";
      attendreMot(j);
    };

    /** Un nouveau temps commence pour la bombe : elle garde la chaleur qu’elle a prise. */
    const retenir = (): void => {
      const t = maintenant();
      if (meche && t < meche.nonRetourA) meche.chaleur = chaleurA(t);
      recueA = t;
    };

    /** Lance ou relance l’attente du joueur qui a la bombe. */
    const attendreMot = (j: Joueur): void => {
      retenir();
      const t = recueA;
      const m = meche as NonNullable<typeof meche>;
      if (absent(j)) {
        // Personne pour chercher : elle attend, elle ne passe pas le point de non-retour.
        froide = true;
        if (t < m.nonRetourA) m.nonRetourA = Infinity;
        programmer(duree(j.absences === 0 ? "absent" : "ricochet"), () => {
          j.absences++;
          noter({ type: "passe", joueurId: j.id, pourquoi: "absent", exemple: "" });
          donner(suivant(j));
        });
      } else {
        j.absences = 0;
        froide = !j.recue || tourFroid === tour;
        if (froide) {
          // Personne n’est éliminé sans avoir joué : au premier tour de table, la bombe est froide, elle passe sans sauter.
          j.recue = true;
          tourFroid = tour;
          if (t < m.nonRetourA) m.nonRetourA = Infinity;
          programmer(duree("premierTour"), () => {
            noter({ type: "passe", joueurId: j.id, pourquoi: "temps", exemple: reponse });
            donner(suivant(j));
          });
          mesurer();
          afficherTout();
          return battre();
        }
        if (t < m.nonRetourA) m.nonRetourA = t + avantNonRetour(m.chaleur, m);
        const finA = m.nonRetourA + m.panique;
        const fonte = Math.min(1, Math.max(0, (t - finA) / duree("retard") - 1));
        const garanti = Math.max(entre(duree("tourPlancher"), duree("tourPlancherFinal"), fonte), duree("tourMin") * SURSIS ** sursis);
        if (t + garanti > finA) sursis++;
        programmer(Math.max(garanti, finA - t), exploser);
      }
      mesurer();
      afficherTout();
      battre();
    };

    const exploser = (): void => {
      const j = actif as Joueur;
      meche = null;
      combo = 0;
      motsA = [];
      if (!ctx.entrainement) eliminer(j);
      noter({ type: "boum", joueurId: j.id, elimine: !ctx.entrainement, exemple: reponse });
      etape = "boum";
      tensionVue = 1;
      // La dernière frappe reste lisible sous l’image figée : c’est tout le drame.
      afficherTout();
      programmer(duree("boum"), () => {
        if (ctx.entrainement || debout().length <= 1) return finir();
        const apres = suivant(j);
        if (duel()) annoncer(apres, duree("duel"));
        else donner(apres);
      });
    };

    // ─── Entraînement ─────────────────────────────────────────────────────────────────────────────────────────────
    const essayer = (): void => {
      const essai = aEssayer.shift();
      // Tout le monde a essayé : la bombe revient chez le premier, le temps de voir le dernier mot, et saute pour de faux.
      const j = essai ?? cercle.find((x) => !absent(x));
      if (!j) return finir();
      if (absent(j)) return essayer();
      demo = !essai;
      nouvellesLettres(j);
      etape = "tour";
      actif = j;
      tour++;
      frappe = "";
      recueA = maintenant();
      essaiMs = demo ? duree("demo") : Math.min(duree("essai"), duree("entrainement") / cercle.length);
      programmer(essaiMs, () => {
        if (demo) return exploser();
        noter({ type: "passe", joueurId: j.id, pourquoi: "temps", exemple: reponse });
        essayer();
      });
      mesurer();
      afficherTout();
      battre();
    };

    const finir = (): void => {
      etape = "fini";
      arreter();
      ctx.signaler.jeuTermine();
    };
    const arreter = (): void => {
      minuteur?.annuler();
      pouls?.annuler();
      vueEnAttente?.annuler();
      vueEnAttente = null;
    };

    // ─── Messages ─────────────────────────────────────────────────────────────────────────────────────────────────
    const refusDe = (mot: string): RefusSauter | null => (!mot.includes(lettres) ? "lettres" : dits.has(mot) ? "deja_dit" : existe(mot) ? null : "inconnu");

    const proposer = (j: Joueur, mot: string): void => {
      frappe = mot;
      const raison = refusDe(mot);
      if (raison) {
        noter({ type: "refus", joueurId: j.id, mot, raison, lettres });
        return afficherTout();
      }
      const t = maintenant();
      dits.add(mot);
      j.mots++;
      motsTotal++;
      motsA = [...motsA.filter((a) => t - a < 10_000 * echelle), t];
      combo = t - recueA <= duree("combo") ? combo + 1 : 1;
      meilleurCombo = Math.max(meilleurCombo, combo);
      if (mot.length > j.plusLong.length) j.plusLong = mot;
      const inExtremis = tensionVue >= SAUTER_PANIQUE;
      if (inExtremis) j.sangFroid++;
      noter({ type: "valide", joueurId: j.id, mot, inExtremis });
      if (ctx.entrainement) return essayer();
      if (meche) meche.chaleur += MOT_BRULE + COMBO_BRULE * Math.min(6, combo - 1);
      donner(suivant(j));
    };

    const souffler = (j: Joueur): string | undefined => {
      if (!enJeu()) return undefined;
      if (j.place === null) return ENCORE_DEBOUT;
      if (j.souffles > 0 && maintenant() - j.dernierSouffleA < duree("souffle")) return SOUFFLE_COURT;
      j.dernierSouffleA = maintenant();
      j.souffles++;
      souffle = { n: (souffle?.n ?? 0) + 1, joueurId: j.id };
      // Son téléphone compte le souffle tout de suite ; les autres écrans, au prochain rafraîchissement.
      afficherTelephone(j);
      rafraichir();
      return undefined;
    };

    return {
      demarrerIntro() {
        const regle = ctx.dejaJoue ? RAPPEL : REGLE;
        montrer("tele", { etape: "intro", regle, exemple: ctx.alea.choisir(EXEMPLES) });
        for (const id of ids) montrer(id, { etape: "intro", regle });
      },

      demarrerJeu() {
        const debutA = maintenant();
        finJeuA = ctx.finJeuA() ?? debutA + DUREE_JEU_S * 1000;
        echelle = ctx.entrainement ? 1 : Math.min(1, (finJeuA - debutA) / (DUREE_JEU_S * 1000));
        if (ctx.presents().size === 0) return finir();
        if (ctx.entrainement) {
          // Le moteur peut laisser moins de temps que prévu à l’entraînement : la démonstration doit y tenir.
          echelle = Math.min(1, (finJeuA - debutA) / (D.depart + D.entrainement + D.demo + D.boum + D.marge));
          aEssayer = [...cercle];
          etape = "depart";
          actif = cercle.find((j) => !absent(j)) ?? null;
          tour++;
          afficherTout();
          return programmer(duree("depart"), essayer);
        }
        annoncer(ctx.alea.choisir(cercle), duree("depart"));
      },

      recevoir(joueur, message) {
        const j = parId.get(joueur);
        if (!j) return undefined;
        if (typeof message !== "object" || message === null) return INVALIDE;
        const { tour: duTour, frappe: tape, mot, souffle: souffler_ } = message as Record<"tour" | "frappe" | "mot" | "souffle", unknown>;
        if (souffler_ === true) return souffler(j);
        const texte = typeof mot === "string" ? mot : tape;
        if (typeof duTour !== "number" || typeof texte !== "string" || texte.length > SAUTER_MOT_MAX || !/^[A-Z]*$/.test(texte) || mot === "") return INVALIDE;
        // Parti d’un téléphone juste avant que la bombe passe ou saute : la télé montre déjà la suite, rien à dire.
        if (duTour < tour || (etape === "boum" && actif === j)) return undefined;
        if (etape !== "tour" || actif !== j || duTour !== tour) return typeof mot === "string" ? PAS_TON_TOUR : undefined;
        if (typeof mot === "string") {
          if (demo) return undefined;
          if (maintenant() - recueA < duree("lecture")) return TROP_VITE;
          proposer(j, mot);
        } else if (texte !== frappe) {
          frappe = texte;
          rafraichir();
        }
        return undefined;
      },

      joueurDeconnecte(joueur) {
        if (!enJeu()) return;
        if (ctx.presents().size === 0) return finir();
        if (etape !== "tour" || actif?.id !== joueur) return;
        if (ctx.entrainement) essayer();
        else attendreMot(actif);
      },

      joueurReconnecte(joueur) {
        const j = parId.get(joueur);
        if (!j || !enJeu()) return;
        j.absences = 0;
        // Son écran repart de zéro : il lui faut la vue, même s’il l’avait déjà eue.
        envoyees.delete(j.id);
        if (etape === "tour" && actif === j && !ctx.entrainement) return attendreMot(j);
        afficherTelephone(j);
      },

      bonneReponse: () => (etape === "tour" ? reponse : undefined),

      terminer(): ResultatMiniJeu {
        etape = "fini";
        arreter();
        // Un point par joueur sauté avant soi. Fin imposée : ceux qui restent sont à égalité, les mots les départagent.
        const sautes = elimines();
        const points = new Map(cercle.map((j) => [j.id, j.place === null ? sautes : cercle.length - j.place]));
        const joueur = (id: IdJoueur): Joueur => parId.get(id) as Joueur;
        classement = ctx.classer(points, (a, b) => joueur(b).mots - joueur(a).mots || joueur(b).plusLong.length - joueur(a).plusLong.length);
        issue = issueDuClassement(points, ids.length, { regle: DEPARTAGE, personne: PERSONNE });
        const long = [...cercle].sort((a, b) => b.plusLong.length - a.plusLong.length)[0];
        const pseudo = ctx.joueurs.find((j) => j.id === long?.id)?.pseudo;
        const faitsMarquants = long?.plusLong ? [`Le mot le plus long est de ${pseudo}\u00a0: ${long.plusLong}`] : [];
        if (meilleurCombo >= 4) faitsMarquants.push(`${meilleurCombo} mots coup sur coup, sans respirer`);
        return {
          classement,
          stats: Object.fromEntries(cercle.map((j) => [j.id, { mots: j.mots, plusLong: j.plusLong, sangFroid: j.sangFroid }])),
          faitsMarquants,
        };
      },

      demarrerResultats() {
        const lignes = classement.map((joueurId) => {
          const { mots, plusLong, sangFroid } = parId.get(joueurId) as Joueur;
          return { joueurId, mots, plusLong, sangFroid };
        });
        montrer("tele", { etape: "resultats", classement: lignes, issue });
        lignes.forEach(({ joueurId, ...reste }, i) => montrer(joueurId, { etape: "resultats", rang: i + 1, ...reste, issue }));
      },

      detruire() {
        etape = "fini";
        arreter();
      },
    };
  },

  messages: S.ou(
    S.objet({ tour: S.entier(1, 99_999), frappe: S.chaine(SAUTER_MOT_MAX) }),
    S.objet({ tour: S.entier(1, 99_999), mot: S.chaine(SAUTER_MOT_MAX, 1) }),
    S.objet({ souffle: S.enum(true) }),
  ),

  bot: botCaVaSauter,
};
