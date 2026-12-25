// Mini-jeu « Ça va sauter » : la bombe passe de joueur en joueur, chacun doit trouver un mot qui contient ses lettres.
// Contrat : docs/mini-jeux/README.md. Critères de qualité : docs/mini-jeux/normes.md.
//
// Une manche : la bombe tourne dans l’ordre du cercle. Mot trouvé, elle passe avec d’autres lettres. Elle saute à une
// heure que personne ne connaît : une vie en moins, et le suivant hérite des mêmes lettres. Le dernier en vie gagne.
// Points par place, cumulés d’une manche à l’autre ; il faut avoir trouvé un mot dans la manche pour en marquer,
// ou gagner sans avoir jamais reçu la bombe. La dernière manche compte double.
// La mèche se voit et ne ment pas : elle brûle jusqu’à `finA`, où la flamme entre dans la bombe. L’explosion vient après
// un délai tiré au sort, qui ne sort jamais du serveur. Premier passage de la manche : plus de temps, lettres faciles.
// Durée : à chaque début de manche, le temps restant se partage en manches de longueur normale ; s’il n’en tient plus
// qu’une, c’est la dernière. Dans une manche, les bombes visent un seul survivant à `souplesseA` ; au butoir, peu après,
// elle s’arrête (personne n’attend longtemps) et on classe sur les vies, puis les mots.
// Dictionnaire : ca-va-sauter-dico/ (Dicollecte, MPL 2.0). Bots : ca-va-sauter-bot.ts.
import {
  ID_CA_VA_SAUTER,
  longueurMeche,
  SAUTER_ALPHABET,
  SAUTER_ECHECS_MEMES_LETTRES,
  SAUTER_MOT_MAX,
  SAUTER_PREMIER_TOUR_MIN_MS,
  SAUTER_TOUR_MIN_MS,
  SAUTER_VIES,
  SAUTER_VIES_MAX,
  type FaitSauter,
  type IssueMiniJeu,
  type JoueurSauter,
  type MancheSauter,
  type MecheSauter,
  type RefusSauter,
  type VueTeleCaVaSauter,
  type VueTelephoneCaVaSauter,
} from "@blink/shared";
import type { ContexteMiniJeu, IdJoueur, InstanceMiniJeu, MinuteurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { botCaVaSauter } from "./ca-va-sauter-bot.js";
import { chargerDictionnaire, courantsAvec, existe, LETTRES, motAvec } from "./ca-va-sauter-dico/index.js";
import { issueDuClassement } from "./classement.js";
import { avancement } from "./manches.js";
import { S } from "./schema.js";

const REGLE = "La bombe est chez toi\u00a0: tape un mot qui contient ses lettres avant qu’elle saute.";
const RAPPEL = "Trouve un mot qui contient les lettres de la bombe avant qu’elle saute.";
const DEPARTAGE = "À égalité\u00a0: le plus de mots trouvés, puis le mot le plus long.";
const PERSONNE = "Personne n’a trouvé de mot\u00a0: rangs tirés au sort.";
const PAS_TON_TOUR = "La bombe n’est pas chez toi.";
const TROP_VITE = "Pas si vite.";
const INVALIDE = "Message invalide.";

const DUREE_JEU_S = 390;

/** Durées en ms, pour une phase entière. Dans une phase raccourcie par un essai, elles raccourcissent d’autant. */
const D = {
  depart: 3_000,
  /** Dans une grande table, on attend déjà assez son tour. */
  departGrande: 2_200,
  boum: 1_600,
  manche: 6_000,
  /** Joueur parti : la bombe attend ce temps chez lui, puis passe. */
  absent: 2_000,
  tourMin: SAUTER_TOUR_MIN_MS,
  premierTourMin: SAUTER_PREMIER_TOUR_MIN_MS,
  /** La flamme entrée, la bombe saute après un délai tiré au sort entre les deux. */
  dedansMin: 1_000,
  dedansMax: 3_000,
  /** Reçue la flamme déjà dedans : ce que le hasard ajoute au temps garanti. */
  sursautMax: 700,
  /** Personne ne lit les lettres et ne tape un mot en moins de temps : c’est un programme. */
  lecture: 400,
  bombeMin: 10_000,
  bombeMax: 30_000,
  /** Le plus long tirage baisse d’autant par joueur au-delà de trois : une grande table a plus de vies à prendre. */
  bombeParJoueur: 2_600,
  /** Avant le premier éliminé, la bombe ne dure jamais moins que ça ; ensuite, elle peut descendre à un seul tour. */
  bombePlancher: 5_500,
  /** Durée moyenne d’une bombe à trois joueurs, pour les prévisions, et ce qu’elle perd par joueur de plus. */
  bombeMoyenne: 17_000,
  /** À une seule vie, la première bombe fait presque un tour de table, pour que chacun ait joué avant la panique. */
  premiereParJoueur: 5_500,
  premiereMax: 40_000,
  /** Les suivantes, explosion comprise. */
  suivante: 10_500,
  moyenneParJoueur: 1_300,
  /** Après le premier éliminé, la première explosion passé ce délai termine la manche : les bombes pressent d’autant. */
  apresPremier: 45_000,
  /** Le même délai dans une grande table, où il reste plus de monde à départager. */
  apresPremierGrande: 60_000,
  /** Entre la fin souple et le butoir : une table rapide peut se passer la bombe sans qu’elle saute. */
  sursis: 13_000,
  /** Ce qu’une bombe dépasse en moyenne, puisque chacun a toujours ses cinq secondes. */
  retard: 10_400,
  /** Le moteur ne doit jamais couper la dernière manche. */
  marge: 1_000,
  finaleMin: 45_000,
} as const;
/** À chaque explosion, la bombe suivante dure un peu moins. */
const USURE = 0.94;
/** Et d’une manche à l’autre, un peu moins encore. */
const NERFS = 0.93;
/** À deux, la bombe fait du ping-pong. */
const DUEL = 0.75;
/** À partir de ce nombre de joueurs, une seule vie par manche : des manches plus courtes, et plus nombreuses. */
const UNE_VIE = 6;
const GRANDE_TABLE = 7;
/** Part des suites de lettres, les plus faciles d’abord, réservée à qui reçoit la bombe pour la première fois. */
const FACILES = 0.2;
const RANG = new Map(LETTRES.map(([lettres], i) => [lettres, i / LETTRES.length]));

const EXEMPLES = [
  { lettres: "TRI", mot: "PATRIE" },
  { lettres: "CHA", mot: "CHAPEAU" },
  { lettres: "OIR", mot: "MIROIR" },
  { lettres: "LON", mot: "PANTALON" },
] as const;

interface Joueur {
  id: IdJoueur;
  vies: number;
  place: number | null;
  /** Tours manqués de suite, parti. */
  absences: number;
  motsManche: number;
  /** La bombe est passée chez lui dans cette manche. */
  recue: boolean;
  /** Mots trouvés la flamme déjà dans la bombe, dans toute la partie. */
  sangFroid: number;
  longManche: number;
  lettres: Set<string>;
  /** Les mêmes, dans l’ordre alphabétique, telles que les vues les montrent. */
  lettresTriees: string;
  points: number;
  mots: number;
  plusLong: string;
}

type Etape = "intro" | "depart" | "tour" | "boum" | "manche" | "fini";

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
    /** L’ordre du cercle : tiré au sort une fois, il ne change plus. */
    const cercle = ctx.classer(new Map(ids.map((id) => [id, ctx.alea.suivant()]))).map(
      (id): Joueur => ({ id, vies: 0, place: null, absences: 0, motsManche: 0, longManche: 0, recue: false, sangFroid: 0, lettres: new Set(), lettresTriees: "", points: 0, mots: 0, plusLong: "" }),
    );
    const parId = new Map(cercle.map((j) => [j.id, j]));

    let etape: Etape = "intro";
    let minuteur: MinuteurMiniJeu | null = null;
    let debutA = 0;
    let finJeuA = 0;
    let auPlusTotA = 0;
    /** 1, ou moins dans une phase raccourcie par un essai. */
    let echelle = 1;
    const duree = (quoi: keyof typeof D): number => D[quoi] * echelle;

    let manche: MancheSauter = { numero: 0, titre: "", double: false };
    let derniere = false;
    let viesPerdues = 0;
    let souplesseA = 0;
    let butoirA = 0;
    let premierElimineA: number | null = null;
    let viesDepart: number = SAUTER_VIES;
    let gains = new Map<IdJoueur, number>();
    let gagnantId = "";

    let tour = 0;
    let actif: Joueur | null = null;
    let recueA = 0;
    /** Heure de l’explosion : secrète, elle ne part dans aucune vue. */
    let explosionA = 0;
    /** La mèche, elle, se voit partout. `null` : la prochaine bombe n’est pas allumée. */
    let meche: MecheSauter | null = null;
    /** Le délai entre la flamme entrée et l’explosion. */
    let secret = 0;
    let tourMinimum = 0;
    let lettres = "";
    const lettresVues = new Set<string>();
    let echecs = 0;
    let frappe = "";
    let reponse = "";
    let dits = new Set<string>();
    let numeroFait = 0;
    let fait: FaitSauter | null = null;
    const faitsDe = new Map<IdJoueur, FaitSauter>();

    let classement: IdJoueur[] = [];
    let issue: IssueMiniJeu = { gagnant: false, departage: null };

    const vivants = (): Joueur[] => cercle.filter((j) => j.vies > 0);
    const absent = (j: Joueur): boolean => !ctx.presents().has(j.id);
    const suivant = (de: Joueur): Joueur => {
      const depuis = cercle.indexOf(de);
      for (let i = 1; i < cercle.length; i++) {
        const j = cercle[(depuis + i) % cercle.length] as Joueur;
        if (j.vies > 0) return j;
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
      faitsDe.set(f.joueurId, fait);
    };

    // ─── Vues ─────────────────────────────────────────────────────────────────────────────────────────────────────
    const vueJoueurs = (): JoueurSauter[] =>
      cercle.map((j) => ({ joueurId: j.id, vies: j.vies, place: j.place, points: j.points, mots: j.mots, lettres: j.lettresTriees }));
    const duel = (): boolean => vivants().length === 2;

    /** Combien de passages avant ce joueur : 0 s’il a la bombe, `null` s’il est éliminé. */
    const passagesAvant = (j: Joueur): number | null => {
      if (j.vies === 0 || !actif) return null;
      if (j === actif) return etape === "tour" ? 0 : etape === "depart" ? 1 : vivants().length;
      let n = etape === "depart" ? 2 : 1;
      for (let k = suivant(actif); k !== j && n <= cercle.length + 1; k = suivant(k)) n++;
      return n;
    };

    const afficherTele = (): void => {
      let vue: VueTeleCaVaSauter;
      if (etape === "manche") {
        const parPlace = [...cercle].sort((a, b) => (a.place ?? 0) - (b.place ?? 0));
        vue = { etape: "manche", manche, gagnantId, joueurs: vueJoueurs(), gains: parPlace.map((j) => ({ joueurId: j.id, gain: gains.get(j.id) ?? 0, mots: j.motsManche })), derniere: estLaFin() };
      } else if (etape === "depart" || etape === "tour" || etape === "boum") {
        vue = { etape: "jeu", mode: etape, manche, tour, joueurs: vueJoueurs(), actifId: actif?.id ?? null, lettres, frappe, fait, meche: etape === "tour" ? meche : null, duel: duel() };
      } else return;
      ctx.tele.afficher(vue);
    };

    const afficherTelephone = (j: Joueur): void => {
      let vue: VueTelephoneCaVaSauter;
      if (etape === "manche") vue = { etape: "manche", manche, place: j.place ?? cercle.length, gain: gains.get(j.id) ?? 0, mots: j.motsManche, points: j.points, derniere: estLaFin() };
      else if (etape === "depart" || etape === "tour" || etape === "boum") {
        vue = {
          etape: "jeu",
          manche,
          tour,
          aMoi: etape === "tour" && actif === j,
          actifId: actif?.id ?? null,
          avantMoi: passagesAvant(j),
          lettres,
          vies: j.vies,
          place: j.place,
          points: j.points,
          lettresFaites: j.lettresTriees,
          fait: faitsDe.get(j.id) ?? null,
          meche: etape === "tour" ? meche : null,
          duel: duel(),
        };
      } else return;
      ctx.telephone(j.id).afficher(vue);
    };

    const afficherTout = (): void => {
      afficherTele();
      for (const j of cercle) afficherTelephone(j);
    };

    // ─── Lettres ──────────────────────────────────────────────────────────────────────────────────────────────────
    /** Un mot courant qui marche : la bonne réponse. Le serveur la garde pour lui. */
    const grande = (): boolean => cercle.length >= GRANDE_TABLE;
    const presse = (): boolean => premierElimineA !== null;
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

    /** D’abord les suites de lettres les plus faciles, puis de plus en plus rares. */
    const nouvellesLettres = (pour: Joueur): void => {
      echecs = 0;
      // Les lettres rares arrivent dès le premier éliminé : la fin de manche va plus vite.
      const ou = presse() ? 1 : avancement(ctx, debutA);
      const premier = pour.recue ? Math.floor(LETTRES.length * (presse() ? 0.6 : 0.28 * ou)) : 0;
      const dernier = Math.floor((LETTRES.length - 1) * (pour.recue ? (presse() ? 1 : 0.12 + 0.78 * ou) : FACILES));
      let trouve = false;
      for (let essai = 0; essai < 40 && !trouve; essai++) {
        const [choix] = LETTRES[ctx.alea.entier(premier, dernier)] as readonly [string, number];
        if (lettresVues.has(choix) && essai < 30) continue;
        lettres = choix;
        trouve = choisirReponse();
      }
      // Une table si rapide que les mots courants y sont tous passés : un mot plus rare fera l’affaire.
      if (!trouve) reponse = motAvec(lettres, dits, ctx.alea.suivant()) ?? reponse;
      lettresVues.add(lettres);
    };

    // ─── Déroulement ──────────────────────────────────────────────────────────────────────────────────────────────
    const apresPremier = (): number => duree(grande() ? "apresPremierGrande" : "apresPremier");
    /** Durée moyenne d’une bombe à cette table, explosion comprise. */
    const parExplosion = (): number => duree("bombeMoyenne") - (cercle.length - 3) * duree("moyenneParJoueur") + duree("boum");
    const dureeDepart = (): number => duree(grande() ? "departGrande" : "depart");
    /** La première bombe d’une manche à une vie. */
    const premiereBombe = (): number => Math.min(duree("premiereMax"), cercle.length * duree("premiereParJoueur"));
    /** Longueur normale d’une manche où chaque présent commence avec tant de vies, écran des points compris. */
    const longueur = (vies: number, presents: number): number =>
      dureeDepart() + duree("manche") + (vies === 1 ? premiereBombe() + (presents - 1) * duree("suivante") : (vies * presents - 1) * parExplosion());

    /** Après le premier éliminé, le moins que puissent durer tant d’explosions. */
    const suiteMin = (explosions: number): number => Math.min(Math.max(0, explosions) * (duree("tourMin") + duree("boum")), apresPremier());

    /** Au plus, ce que la première bombe peut durer pour que la dernière manche atteigne les 5 minutes. */
    const premiereMax = (vies: number): number => Math.max(duree("bombeMax"), vies === 1 ? 1.3 * premiereBombe() : 0);

    const commencerManche = (): void => {
      const debut = maintenant();
      const presents = Math.max(2, cercle.filter((j) => !absent(j)).length);
      const fin = finJeuA - duree("marge") - duree("manche") - duree("boum");
      // On vise la fin entre les 5 minutes et la limite, et on partage ce qui reste en manches de longueur normale.
      const reste = (auPlusTotA + finJeuA) / 2 - debut;
      const partager = (v: number): { vies: number; nombre: number; part: number } => {
        // La dernière : celle qui dépasse les 5 minutes sans faire attendre plus que les autres ses premiers éliminés.
        const finTot = debut + dureeDepart() + (premiereMax(v) + duree("boum") + (v - 1) * (duree("bombeMax") + duree("boum"))) + suiteMin(v * (presents - 1) - 1) + duree("manche");
        const nombre = finTot >= auPlusTotA ? 1 : Math.max(2, Math.round(reste / longueur(v, presents)));
        return { vies: v, nombre, part: reste / nombre };
      };
      let plan = partager(cercle.length >= UNE_VIE ? 1 : SAUTER_VIES);
      if (plan.vies > 1 && plan.part < 0.85 * longueur(plan.vies, presents)) plan = partager(1);
      const { vies, nombre, part } = plan;

      derniere = nombre === 1;
      const dejaAnnoncee = manche.double || manche.titre === "Prolongation";
      const titre = !derniere ? `Manche ${manche.numero + 1}` : dejaAnnoncee ? "Prolongation" : "Dernière manche";
      manche = { numero: manche.numero + 1, titre, double: derniere && !dejaAnnoncee };
      const reserve = Math.max(duree("finaleMin"), 0.7 * longueur(1, presents));
      butoirA = derniere ? fin : Math.min(fin - reserve, debut + part + duree("sursis"));
      souplesseA = butoirA - duree("sursis") - (derniere ? 0 : duree("manche"));
      premierElimineA = null;
      viesDepart = vies;
      // Plus la place d’un seul tour : on en reste là.
      if (debut + dureeDepart() + duree("tourMin") > butoirA) return finir();

      for (const j of cercle) Object.assign(j, { vies, place: null, absences: 0, motsManche: 0, longManche: 0, recue: false });
      viesPerdues = 0;
      dits = new Set();
      gains = new Map();
      meche = null;
      fait = null;
      faitsDe.clear();
      frappe = "";
      actif = ctx.alea.choisir(cercle);
      nouvellesLettres(actif);
      tour++;
      etape = "depart";
      afficherTout();
      const premier = actif;
      programmer(dureeDepart(), () => donner(premier));
    };

    const tirerBombe = (): number => {
      const max = duree("bombeMax") - (cercle.length - 3) * duree("bombeParJoueur");
      const min = duree("bombeMin");
      let tire = (min + ctx.alea.suivant() * (max - min)) * USURE ** viesPerdues * NERFS ** (manche.numero - 1) * (duel() ? DUEL : 1);
      // Dernière manche : elle ne doit pas finir avant les 5 minutes, même si chaque bombe saute. Ce qui manque va aux
      // premières bombes, pendant que tout le monde joue encore.
      const enJeu = vivants().map((j) => j.vies);
      const restantes = Math.max(1, enJeu.reduce((a, b) => a + b, 0) - Math.max(...enJeu));
      const ensuite = suiteMin(restantes - 1);
      const manque = derniere ? auPlusTotA - duree("manche") - maintenant() - ensuite - duree("boum") : 0;
      // Les bombes se partagent le temps qui reste, pour finir sur un seul joueur en vie. À une vie, la première est libre :
      // personne n’attend encore.
      if (presse() || viesDepart > 1) {
        const chacune = (souplesseA - maintenant()) / restantes - duree("boum") - duree("retard") * (presse() ? 1 : 0.5);
        tire = Math.min(tire, chacune * (0.8 + 0.4 * ctx.alea.suivant()));
      }
      if (!presse() && viesDepart === 1) tire = premiereBombe() * (0.85 + 0.3 * ctx.alea.suivant());
      const plancher = presse() ? duree("tourMin") * (1 + 0.05 * ctx.alea.suivant()) : duree("bombePlancher") * (1 + 0.3 * ctx.alea.suivant());
      return Math.max(plancher, tire, Math.min(manque, presse() ? duree("bombeMax") : premiereMax(viesDepart)));
    };

    const eliminer = (j: Joueur): void => {
      j.place = vivants().length;
      j.vies = 0;
    };

    /** La bombe arrive chez ce joueur. */
    const donner = (vers: Joueur): void => {
      let j = vers;
      // Déjà parti au passage précédent, et toujours absent : éliminé de la manche.
      while (absent(j) && j.absences > 0 && vivants().length > 1) {
        viesPerdues += j.vies;
        eliminer(j);
        noter({ type: "absent", joueurId: j.id });
        j = suivant(j);
      }
      if (vivants().length <= 1) return finirManche();
      etape = "tour";
      actif = j;
      recueA = maintenant();
      tourMinimum = duree(j.recue ? "tourMin" : "premierTourMin");
      j.recue = true;
      tour++;
      frappe = "";
      attendreMot(j);
    };

    /**
     * Allume une bombe neuve, ou garde la mèche de celle qui arrive : elle brûle plus lentement s’il le faut pour laisser
     * son temps au joueur, et ne repousse jamais. L’heure où la flamme entre se voit : elle ne dépend donc pas du délai
     * secret, et le temps garanti compte sur le plus court.
     */
    const allumer = (minimum: number): void => {
      const t = maintenant();
      const entreeMin = t + minimum - duree("dedansMin");
      if (!meche) {
        secret = duree("dedansMin") + ctx.alea.suivant() * (duree("dedansMax") - duree("dedansMin"));
        const finA = Math.min(butoirA - duree("dedansMax"), t + tirerBombe() - (duree("dedansMin") + duree("dedansMax")) / 2);
        meche = { reste: 1, debutA: t, finA: Math.round(Math.max(entreeMin, finA)) };
      } else if (t < meche.finA) {
        meche = { reste: Math.floor(longueurMeche(meche, t) * 10_000) / 10_000, debutA: t, finA: Math.round(Math.max(entreeMin, meche.finA)) };
      } else {
        meche = { reste: 0, debutA: t, finA: meche.finA };
        explosionA = Math.max(explosionA, t + minimum + ctx.alea.suivant() * duree("sursautMax"));
        return;
      }
      explosionA = meche.finA + secret;
    };

    /** Lance ou relance l’attente du joueur qui a la bombe. */
    const attendreMot = (j: Joueur): void => {
      // Plus la place d’un tour entier avant la fin de la manche.
      if (maintenant() + tourMinimum + duree("dedansMax") - duree("dedansMin") > butoirA) return finirManche();
      if (absent(j)) {
        if (!meche) allumer(duree("tourMin"));
        programmer(duree("absent"), () => {
          j.absences++;
          noter({ type: "absent", joueurId: j.id });
          donner(suivant(j));
        });
        return afficherTout();
      }
      j.absences = 0;
      allumer(tourMinimum);
      programmer(explosionA - maintenant(), exploser);
      afficherTout();
    };

    const exploser = (): void => {
      const j = actif as Joueur;
      meche = null;
      viesPerdues++;
      if (j.vies > 1) j.vies--;
      else {
        eliminer(j);
        if (premierElimineA === null) {
          premierElimineA = maintenant();
          const plusTot = derniere ? auPlusTotA - duree("manche") : 0;
          souplesseA = Math.min(souplesseA, Math.max(premierElimineA + apresPremier(), plusTot));
          butoirA = Math.min(butoirA, souplesseA + duree("sursis"));
        }
      }
      noter({ type: "boum", joueurId: j.id, elimine: j.vies === 0 });
      // Un mot valable tapé mais pas envoyé : toute la table l’a lu à la télé, le suivant ne peut pas le recopier.
      if (frappe && refusDe(frappe) === null) dits.add(frappe);
      frappe = "";
      etape = "boum";
      afficherTout();
      programmer(duree("boum"), () => {
        if (vivants().length <= 1) return finirManche();
        const apres = suivant(j);
        const tropDures = !apres.recue && (RANG.get(lettres) ?? 1) > FACILES;
        if (++echecs >= SAUTER_ECHECS_MEMES_LETTRES || tropDures || !choisirReponse()) nouvellesLettres(apres);
        donner(apres);
      });
    };

    /** Donne une place à chacun (vies, puis mots de la manche, puis mot le plus long), et les points. */
    const reglerManche = (): void => {
      const hasard = new Map(cercle.map((j) => [j, ctx.alea.suivant()]));
      const restants = vivants().sort(
        (a, b) => b.vies - a.vies || b.motsManche - a.motsManche || b.longManche - a.longManche || (hasard.get(a) as number) - (hasard.get(b) as number),
      );
      restants.forEach((j, i) => (j.place = i + 1));
      gagnantId = restants[0]?.id ?? "";
      for (const j of cercle) {
        // Resté le dernier sans que la bombe soit jamais venue chez lui : il n’a pas pu trouver de mot, il marque quand même.
        const joue = j.motsManche > 0 || (j.place === 1 && !j.recue && !absent(j));
        const gain = joue ? (cercle.length + 1 - (j.place as number)) * (manche.double ? 2 : 1) : 0;
        gains.set(j.id, gain);
        j.points += gain;
      }
    };

    /** Une dernière manche écourtée par des départs ne termine pas le jeu avant les 5 minutes. */
    const estLaFin = (): boolean => derniere && finMancheA >= auPlusTotA;
    let finMancheA = 0;
    const finirManche = (): void => {
      reglerManche();
      etape = "manche";
      finMancheA = maintenant() + duree("manche");
      afficherTout();
      programmer(duree("manche"), () => (estLaFin() ? finir() : commencerManche()));
    };

    const finir = (): void => {
      etape = "fini";
      minuteur?.annuler();
      ctx.signaler.jeuTermine();
    };

    // ─── Messages ─────────────────────────────────────────────────────────────────────────────────────────────────
    const refusDe = (mot: string): RefusSauter | null => (!mot.includes(lettres) ? "lettres" : dits.has(mot) ? "deja_dit" : existe(mot) ? null : "inconnu");

    const proposer = (j: Joueur, mot: string): void => {
      frappe = mot;
      const raison = refusDe(mot);
      if (raison) {
        noter({ type: "refus", joueurId: j.id, mot, raison });
        afficherTele();
        return afficherTelephone(j);
      }
      dits.add(mot);
      j.mots++;
      j.motsManche++;
      j.longManche = Math.max(j.longManche, mot.length);
      if (mot.length > j.plusLong.length) j.plusLong = mot;
      for (const l of mot) if (SAUTER_ALPHABET.includes(l)) j.lettres.add(l);
      const complet = j.lettres.size === SAUTER_ALPHABET.length;
      if (complet) j.lettres.clear();
      j.lettresTriees = [...j.lettres].sort().join("");
      const vie = complet && j.vies < SAUTER_VIES_MAX;
      if (vie) j.vies++;
      const inExtremis = meche !== null && maintenant() >= meche.finA;
      if (inExtremis) j.sangFroid++;
      noter({ type: "valide", joueurId: j.id, mot, vie, inExtremis });
      const apres = suivant(j);
      nouvellesLettres(apres);
      donner(apres);
    };

    return {
      demarrerIntro() {
        const regle = ctx.dejaJoue ? RAPPEL : REGLE;
        const vueTele: VueTeleCaVaSauter = { etape: "intro", regle, exemple: ctx.alea.choisir(EXEMPLES) };
        ctx.tele.afficher(vueTele);
        const vue: VueTelephoneCaVaSauter = { etape: "intro", regle };
        for (const id of ids) ctx.telephone(id).afficher(vue);
      },

      demarrerJeu() {
        debutA = maintenant();
        finJeuA = ctx.finJeuA() ?? debutA + DUREE_JEU_S * 1000;
        auPlusTotA = ctx.finAuPlusTotA() ?? debutA;
        echelle = Math.min(1, (finJeuA - debutA) / (DUREE_JEU_S * 1000));
        if (ctx.presents().size === 0) return finir();
        commencerManche();
      },

      recevoir(joueur, message) {
        const j = parId.get(joueur);
        if (!j) return undefined;
        if (typeof message !== "object" || message === null) return INVALIDE;
        const { tour: duTour, frappe: tape, mot } = message as Record<"tour" | "frappe" | "mot", unknown>;
        const texte = typeof mot === "string" ? mot : tape;
        if (typeof duTour !== "number" || typeof texte !== "string" || texte.length > SAUTER_MOT_MAX || !/^[A-Z]*$/.test(texte) || mot === "") return INVALIDE;
        // Parti d’un téléphone juste avant que la bombe passe ou saute : la télé montre déjà la suite, rien à dire.
        if (duTour < tour || (etape === "boum" && actif === j)) return undefined;
        if (etape !== "tour" || actif !== j || duTour !== tour) return typeof mot === "string" ? PAS_TON_TOUR : undefined;
        if (typeof mot === "string") {
          if (maintenant() - recueA < duree("lecture")) return TROP_VITE;
          proposer(j, mot);
        } else if (texte !== frappe) {
          frappe = texte;
          afficherTele();
        }
        return undefined;
      },

      joueurDeconnecte(joueur) {
        if (etape === "intro" || etape === "fini") return;
        if (ctx.presents().size === 0) return finir();
        if (etape === "tour" && actif?.id === joueur) attendreMot(actif);
      },

      joueurReconnecte(joueur) {
        const j = parId.get(joueur);
        if (!j || etape === "intro" || etape === "fini") return;
        j.absences = 0;
        if (etape === "tour" && actif === j) return attendreMot(j);
        afficherTelephone(j);
        afficherTele();
      },

      bonneReponse: () => (etape === "tour" ? reponse : undefined),

      terminer(): ResultatMiniJeu {
        // Fin imposée au milieu d’une manche : elle se règle sur les vies et les mots.
        if (etape === "tour" || etape === "boum") reglerManche();
        etape = "fini";
        minuteur?.annuler();
        const points = new Map(cercle.map((j) => [j.id, j.points]));
        const joueur = (id: IdJoueur): Joueur => parId.get(id) as Joueur;
        classement = ctx.classer(points, (a, b) => joueur(b).mots - joueur(a).mots || joueur(b).plusLong.length - joueur(a).plusLong.length);
        issue = issueDuClassement(points, ids.length, { regle: DEPARTAGE, personne: PERSONNE });
        const long = [...cercle].sort((a, b) => b.plusLong.length - a.plusLong.length)[0];
        const pseudo = ctx.joueurs.find((j) => j.id === long?.id)?.pseudo;
        return {
          classement,
          stats: Object.fromEntries(cercle.map((j) => [j.id, { points: j.points, mots: j.mots, plusLong: j.plusLong }])),
          faitsMarquants: long?.plusLong ? [`Le mot le plus long est de ${pseudo}\u00a0: ${long.plusLong}`] : [],
        };
      },

      demarrerResultats() {
        const lignes = classement.map((joueurId) => {
          const { points, mots, plusLong, sangFroid } = parId.get(joueurId) as Joueur;
          return { joueurId, points, mots, plusLong, sangFroid };
        });
        const vueTele: VueTeleCaVaSauter = { etape: "resultats", classement: lignes, issue };
        ctx.tele.afficher(vueTele);
        lignes.forEach(({ joueurId, ...reste }, i) => {
          const vue: VueTelephoneCaVaSauter = { etape: "resultats", rang: i + 1, ...reste, issue };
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
    S.objet({ tour: S.entier(1, 99_999), frappe: S.chaine(SAUTER_MOT_MAX) }),
    S.objet({ tour: S.entier(1, 99_999), mot: S.chaine(SAUTER_MOT_MAX, 1) }),
  ),

  bot: botCaVaSauter,
};
