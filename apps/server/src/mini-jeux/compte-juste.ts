// Mini-jeu « Compte juste » (game-design/08-contrat-mini-jeu.md, section 7).
// Règle : la télé montre un pot quelques secondes, puis le referme ; chacun écrit combien de pièces il a comptées. Le plus
// proche emporte les points du pot. Cinq pots, de plus en plus durs et de plus en plus gros, et un dernier pot géant.
// On a 60 s pour répondre, et le pot se vide dès que tout le monde a répondu. Un nombre tapé mais pas envoyé compte aussi.
// Les types des vues et des messages sont dans @blink/shared (mini-jeux/compte-juste.ts).
import {
  COMPTE_JUSTE_MAX,
  COMPTE_JUSTE_MIN,
  ID_COMPTE_JUSTE,
  type EpreuveCompteJuste,
  type IssueMiniJeu,
  type MessageCompteJuste,
  type MouvementPiece,
  type PotCompteJuste,
  type ReponsePot,
  type VueTeleCompteJuste,
  type VueTelephoneCompteJuste,
} from "@blink/shared";
import type { BotMiniJeu, ContexteMiniJeu, IdJoueur, InstanceMiniJeu, MinuteurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { issueDuClassement } from "./classement.js";
import { ACTION_MIN_MS, avancementManche, derniereManche, dureeJeuManches } from "./manches.js";
import { S } from "./schema.js";

const REGLE = "Compte les pièces du pot avant qu’il se ferme\u00a0: le plus proche emporte les points.";
const RAPPEL = "Même règle\u00a0: le compte le plus proche emporte les points.";
const DEPARTAGE = "En cas d’égalité, celui qui a le plus de comptes justes, puis un tirage au sort.";
const PERSONNE = "Personne n’a marqué\u00a0: rangs tirés au sort.";

const SAISIE_MS = ACTION_MIN_MS;
const REVELATION_MS = 5_000;
const CLASSEMENT_MS = 4_000;
/** L’épreuve la plus longue : 1,5 s pour lire la consigne, puis 7 s de pièces qui tombent. */
const MONTRE_MAX_MS = 9_000;
/** Un pot plein : après un classement, il garde l’attente à 15 s (5 + 4 + 6). */
const MONTRE_OEIL_MS = 6_000;
/** Le pot reste fermé ce temps : on finit de lire son téléphone, puis on lève les yeux. */
const LEVER_LES_YEUX_MS = 1_800;

const POTS = 5;
const DUREE_JEU_S = dureeJeuManches(POTS, CLASSEMENT_MS + MONTRE_MAX_MS + SAISIE_MS + REVELATION_MS);

/** Points du plus proche, pot après pot ; le dernier vaut toujours `POINTS_DERNIER`. */
const POINTS = [100, 100, 200, 200] as const;
const POINTS_DERNIER = 300;
/** Part du 1er, du 2e et du 3e plus proche. À écart égal, même part. */
const PARTS = [1, 0.5, 0.25] as const;

const EPREUVES: readonly EpreuveCompteJuste[] = ["coup-d-oeil", "une-par-une", "tri", "perce"];

interface Pot extends PotCompteJuste {
  bonNombre: number;
  des: number;
  depart: number | null;
  mouvements: MouvementPiece[];
  ouvre: number;
  ferme: number;
  montreMs: number;
}

/**
 * Un bot compte comme un joueur : presque juste quand les pièces passent une par une, à vue de nez devant un pot plein.
 * Il répond en 4 à 14 s. Sans la bonne réponse (simulateur), il dit un nombre au hasard.
 */
const bot: BotMiniJeu<VueTelephoneCompteJuste, MessageCompteJuste, number> = {
  question: (vue) => (vue.etape === "saisie" && vue.valeurEnvoyee === null ? `pot-${vue.pot}` : null),
  repondre({ vue, reponse, niveau, alea }) {
    if (vue.etape !== "saisie") return [];
    const apresMs = alea.entier(4_000, 14_000);
    if (reponse === undefined) return [{ apresMs, message: { valeur: alea.entier(10, 90) } }];
    const facile = vue.mode === "une-par-une" || vue.mode === "perce";
    if (alea.suivant() < (facile ? 0.35 + 0.4 * niveau : 0.05 + 0.1 * niveau)) return [{ apresMs, message: { valeur: reponse } }];
    const large = facile ? 3 : Math.max(2, Math.round(reponse * (0.35 - 0.15 * niveau)));
    const erreur = alea.entier(1, large) * (alea.suivant() < 0.5 ? -1 : 1);
    return [{ apresMs, message: { valeur: Math.min(vue.max, Math.max(vue.min, reponse + erreur)) } }];
  },
};

/** Instants irréguliers entre `debut` et `fin` (ms), du premier au dernier. */
function instants(ctx: ContexteMiniJeu, n: number, debut: number, fin: number): number[] {
  const pas = (fin - debut) / n;
  return Array.from({ length: n }, (_, i) => Math.round(debut + (i + ctx.alea.suivant() * 0.8) * pas));
}

/** Le pot d’une épreuve. `part` (0 à 1) : où en est la partie, donc la difficulté. */
function remplir(ctx: ContexteMiniJeu, mode: EpreuveCompteJuste, part: number, dernier: boolean): Omit<Pot, keyof PotCompteJuste> {
  const { alea } = ctx;
  const vide = { des: 0, depart: null, mouvements: [], ouvre: 0, ferme: 0 };
  // Entraînement : peu de pièces, presque toujours comptées juste. Le geste s’apprend, pas l’épreuve.
  if (ctx.entrainement) return { ...vide, bonNombre: alea.entier(6, 12), ouvre: LEVER_LES_YEUX_MS, ferme: MONTRE_MAX_MS - 400, montreMs: MONTRE_MAX_MS };
  /** De `a` au début à `b` à la fin. */
  const monte = (a: number, b: number): number => Math.round(a + (b - a) * part);

  if (mode === "coup-d-oeil") {
    // 71 valeurs possibles au moins pour le premier pot : deux parties ne commencent presque jamais pareil.
    const bonNombre = dernier ? alea.entier(150, 300) : alea.entier(monte(20, 50), monte(90, 160));
    return { ...vide, bonNombre, ouvre: LEVER_LES_YEUX_MS, ferme: MONTRE_OEIL_MS - (dernier ? 400 : monte(400, 1_400)), montreMs: MONTRE_OEIL_MS };
  }
  if (mode === "tri") {
    return { ...vide, bonNombre: alea.entier(monte(10, 24), monte(22, 48)), des: alea.entier(monte(6, 16), monte(14, 34)), ouvre: 1_500, ferme: 6_600, montreMs: 7_000 };
  }
  const n = alea.entier(monte(8, 14), monte(13, 22));
  const temps = instants(ctx, n, 1_500, MONTRE_MAX_MS - 900);
  if (mode === "une-par-une") return { ...vide, bonNombre: n, mouvements: temps.map((a) => ({ a, sens: 1 })), montreMs: MONTRE_MAX_MS };
  // Pot percé : dans la seconde moitié de la partie, des pièces rentrent aussi.
  const depart = alea.entier(30, 60);
  const mouvements = temps.map((a): MouvementPiece => ({ a, sens: part >= 0.5 && alea.suivant() < 0.35 ? 1 : -1 }));
  return { ...vide, depart, bonNombre: mouvements.reduce((s, m) => s + m.sens, depart), mouvements, montreMs: MONTRE_MAX_MS };
}

export const compteJuste: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    absent: "dernier",
    id: ID_COMPTE_JUSTE,
    nom: { fr: "Compte juste", en: "Spot On" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 10,
    manches: POTS,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: DEPARTAGE },
    besoins: [],
    contenuRenouvelable: true,
    etiquettes: ["observation", "estimation"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    const ids = ctx.joueurs.map((j) => j.id);
    const totaux = new Map<IdJoueur, number>(ids.map((id) => [id, 0]));
    const justes = new Map<IdJoueur, number>(ids.map((id) => [id, 0]));
    /** Nombres validés, et derniers nombres tapés sans être validés. */
    const reponses = new Map<IdJoueur, number>();
    const brouillons = new Map<IdJoueur, number>();
    let etape: "attente" | "montre" | "saisie" | "revelation" | "classement" | "fini" = "attente";
    let pot: Pot | null = null;
    const suivants: EpreuveCompteJuste[] = [];
    let bilan: ReponsePot[] = [];
    let debutA = 0;
    let finA = 0;
    let dureeMs = 0;
    let minuteur: MinuteurMiniJeu | null = null;
    let resultat: ResultatMiniJeu | null = null;
    let issue: IssueMiniJeu = { gagnant: false, departage: PERSONNE };

    const plusTard = (ms: number, suite: () => void): void => {
      minuteur?.annuler();
      minuteur = ctx.horloge.apres(ms, suite);
    };
    const total = (id: IdJoueur): number => totaux.get(id) ?? 0;
    const classer = (): IdJoueur[] => ctx.classer(totaux, (a, b) => (justes.get(b) ?? 0) - (justes.get(a) ?? 0));
    /** Ce que tous les écrans savent du pot : jamais le nombre de pièces. */
    const enTete = (p: Pot): PotCompteJuste => ({ pot: p.pot, pots: p.pots, essai: p.essai, dernier: p.dernier, points: p.points, mode: p.mode });

    // ---------- Vues ----------

    const montrerTele = (): void => {
      const vue = vueTele();
      if (vue) ctx.tele.afficher(vue);
    };
    const montrer = (): void => {
      montrerTele();
      for (const id of ids) montrerTelephone(id);
    };
    const montrerTelephone = (id: IdJoueur): void => {
      const vue = vueTelephone(id);
      if (vue) ctx.telephone(id).afficher(vue);
    };

    const vueTele = (): VueTeleCompteJuste | null => {
      if (!pot) return null;
      const tete = enTete(pot);
      switch (etape) {
        case "montre": {
          const ouvert = pot.ferme > 0;
          return { etape, ...tete, debutA, ouvre: pot.ouvre, ferme: pot.ferme, pieces: ouvert ? pot.bonNombre : 0, des: pot.des, depart: pot.depart, mouvements: pot.mouvements };
        }
        case "saisie":
          return { etape, ...tete, finA, dureeMs, depart: pot.depart, repondus: ids.filter((id) => reponses.has(id)), attendus: ids.filter((id) => !reponses.has(id) && ctx.presents().has(id)) };
        case "revelation":
          return { etape, ...tete, bonNombre: pot.bonNombre, des: pot.des, reponses: bilan };
        case "classement":
          return { etape, points: pot.points, dernier: pot.dernier, classement: classer().map((joueurId) => ({ joueurId, points: total(joueurId) })) };
        default:
          return null;
      }
    };

    const vueTelephone = (id: IdJoueur): VueTelephoneCompteJuste | null => {
      if (!pot) return null;
      const tete = enTete(pot);
      switch (etape) {
        case "montre":
          return { etape, ...tete, depart: pot.depart };
        case "saisie":
          return {
            etape, ...tete, finA, dureeMs, depart: pot.depart, min: COMPTE_JUSTE_MIN, max: COMPTE_JUSTE_MAX,
            valeurEnvoyee: reponses.get(id) ?? null,
            brouillon: reponses.has(id) ? null : (brouillons.get(id) ?? null),
          };
        case "revelation": {
          const r = bilan.find((b) => b.joueurId === id);
          return { etape, ...tete, bonNombre: pot.bonNombre, maReponse: r?.valeur ?? null, ecart: r?.ecart ?? null, gain: r?.gain ?? 0, total: total(id) };
        }
        case "classement":
          return { etape, rang: classer().indexOf(id) + 1, total: total(id), points: pot.points, dernier: pot.dernier };
        default:
          return null;
      }
    };

    // ---------- Déroulement ----------

    /** Les trois autres épreuves, une fois chacune, dans un ordre tiré au sort ; puis un nouveau tirage. */
    const tirerEpreuve = (): EpreuveCompteJuste => {
      if (suivants.length === 0) {
        const reste = EPREUVES.filter((e) => e !== "coup-d-oeil");
        while (reste.length > 0) suivants.push(...reste.splice(ctx.alea.entier(0, reste.length - 1), 1));
      }
      return suivants.shift() as EpreuveCompteJuste;
    };

    const preparer = (): void => {
      if (ctx.presents().size === 0) return ctx.signaler.jeuTermine();
      const numero = (pot?.pot ?? 0) + 1;
      const dernier = !ctx.entrainement && derniereManche(ctx, numero);
      // Le premier pot et le dernier sont des pots pleins : la règle se comprend d’un coup d’œil, et l’attente reste courte.
      const mode = numero === 1 || dernier ? "coup-d-oeil" : tirerEpreuve();
      pot = {
        ...remplir(ctx, mode, avancementManche(ctx, numero), dernier),
        pot: numero,
        pots: ctx.manches,
        essai: ctx.entrainement,
        dernier,
        points: dernier ? POINTS_DERNIER : (POINTS[numero - 1] ?? POINTS_DERNIER),
        mode,
      };
      reponses.clear();
      brouillons.clear();
      bilan = [];
      if (!dernier || numero === 1) return ouvrir();
      etape = "classement";
      montrer();
      plusTard(CLASSEMENT_MS, ouvrir);
    };

    const ouvrir = (): void => {
      etape = "montre";
      debutA = ctx.horloge.maintenant();
      montrer();
      plusTard((pot as Pot).montreMs, demander);
    };

    const demander = (): void => {
      etape = "saisie";
      const maintenant = ctx.horloge.maintenant();
      finA = Math.min(maintenant + SAISIE_MS, ctx.finJeuA() ?? Number.POSITIVE_INFINITY);
      dureeMs = Math.max(0, finA - maintenant);
      montrer();
      if (toutLeMondeARepondu()) return reveler();
      plusTard(dureeMs, reveler);
    };

    // Les présents : humains connectés et bots. Un absent ne fait jamais attendre.
    const toutLeMondeARepondu = (): boolean => [...ctx.presents()].every((id) => reponses.has(id));

    /** Compte les points du pot, une seule fois. Un nombre tapé mais pas envoyé vaut une réponse. */
    const compter = (): void => {
      if (etape !== "saisie" || !pot) return;
      for (const [id, valeur] of brouillons) if (!reponses.has(id)) reponses.set(id, valeur);
      const { bonNombre, points } = pot;
      const ecarts = [...new Set([...reponses.values()].map((v) => Math.abs(v - bonNombre)))].sort((a, b) => a - b);
      bilan = ctx
        .classer(new Map([...reponses].map(([id, v]) => [id, -Math.abs(v - bonNombre)])))
        .map((joueurId) => {
          const valeur = reponses.get(joueurId) ?? null;
          if (valeur === null) return { joueurId, valeur, ecart: null, gain: 0 };
          const ecart = Math.abs(valeur - bonNombre);
          return { joueurId, valeur, ecart, gain: ecart === 0 ? points * 2 : Math.round(points * (PARTS[ecarts.indexOf(ecart)] ?? 0)) };
        });
      for (const { joueurId, ecart, gain } of bilan) {
        totaux.set(joueurId, total(joueurId) + gain);
        if (ecart === 0) justes.set(joueurId, (justes.get(joueurId) ?? 0) + 1);
      }
    };

    const reveler = (): void => {
      if (etape !== "saisie") return;
      compter();
      etape = "revelation";
      montrer();
      plusTard(REVELATION_MS, () => (derniereManche(ctx, pot?.pot ?? 0) ? ctx.signaler.jeuTermine() : preparer()));
    };

    return {
      demarrerIntro() {
        const regle = ctx.dejaJoue ? RAPPEL : REGLE;
        const vueIntro: VueTeleCompteJuste = { etape: "intro", regle, rappel: ctx.dejaJoue };
        ctx.tele.afficher(vueIntro);
        for (const id of ids) {
          const vue: VueTelephoneCompteJuste = { etape: "intro", regle };
          ctx.telephone(id).afficher(vue);
        }
      },

      demarrerJeu() {
        preparer();
      },

      recevoir(joueur, message) {
        if (!ids.includes(joueur)) return undefined;
        if (etape !== "saisie") return etape === "montre" ? "Attends que le pot se ferme." : "Ce pot est terminé.";
        if (reponses.has(joueur)) return "Tu as déjà répondu.";
        const { valeur, brouillon } = (message ?? {}) as { valeur?: unknown; brouillon?: unknown };
        if (brouillon === true && valeur === null) {
          brouillons.delete(joueur);
          montrerTelephone(joueur);
          return undefined;
        }
        if (typeof valeur !== "number" || !Number.isInteger(valeur) || valeur < COMPTE_JUSTE_MIN || valeur > COMPTE_JUSTE_MAX) {
          return `Entre un nombre entier entre ${COMPTE_JUSTE_MIN} et ${COMPTE_JUSTE_MAX}.`;
        }
        if (brouillon === true) {
          // Il tape encore : gardé, mais on l’attend. La télé n’en sait rien.
          brouillons.set(joueur, valeur);
          montrerTelephone(joueur);
          return undefined;
        }
        reponses.set(joueur, valeur);
        if (toutLeMondeARepondu()) reveler();
        else {
          montrerTele();
          montrerTelephone(joueur);
        }
        return undefined;
      },

      joueurDeconnecte() {
        // Le moteur a déjà retiré le joueur de ctx.presents().
        if (etape !== "saisie") return;
        if (toutLeMondeARepondu()) reveler();
        else montrerTele();
      },

      joueurReconnecte(joueur) {
        montrerTelephone(joueur);
        if (etape === "saisie") montrerTele();
      },

      bonneReponse: () => (etape === "montre" || etape === "saisie" ? pot?.bonNombre : undefined),

      terminer(): ResultatMiniJeu {
        // Coupé pendant la saisie : les réponses déjà données comptent.
        compter();
        etape = "fini";
        minuteur?.annuler();
        const classement = classer();
        issue = issueDuClassement(totaux, ids.length, { regle: DEPARTAGE, personne: PERSONNE });
        const [premier] = classement;
        const n = premier === undefined ? 0 : (justes.get(premier) ?? 0);
        resultat = {
          classement,
          stats: Object.fromEntries(classement.map((id) => [id, { points: total(id), justes: justes.get(id) ?? 0 }])),
          faitsMarquants: issue.gagnant && n > 0 ? [`Le gagnant est tombé juste ${n} fois.`] : [],
        };
        return resultat;
      },

      demarrerResultats() {
        const classement = resultat?.classement ?? ids;
        const vueFin: VueTeleCompteJuste = {
          etape: "resultats",
          classement: classement.map((joueurId) => ({ joueurId, points: total(joueurId), justes: justes.get(joueurId) ?? 0 })),
          issue,
        };
        ctx.tele.afficher(vueFin);
        classement.forEach((id, i) => {
          const vue: VueTelephoneCompteJuste = { etape: "resultats", rang: i + 1, total: total(id), justes: justes.get(id) ?? 0, issue };
          ctx.telephone(id).afficher(vue);
        });
      },

      detruire() {
        etape = "fini";
        minuteur?.annuler();
        reponses.clear();
        brouillons.clear();
      },
    };
  },

  // Les messages des téléphones : { valeur }, et { valeur, brouillon } pendant qu’on tape (la valeur est contrôlée plus finement par le jeu).
  messages: S.ou(S.objet({ valeur: S.nombre(-1e9, 1e9) }), S.objet({ valeur: S.ou(S.nombre(-1e9, 1e9), S.nul()), brouillon: S.enum(true) })),

  bot,
};
