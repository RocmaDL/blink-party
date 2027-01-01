// Mini-jeu « Grand quiz ». Règle : dix questions à quatre réponses, une seule juste. Une bonne réponse vaut 100 points,
// plus jusqu’à 50 selon la vitesse ; une fausse ou absente, rien. 15 s par question (le temps est le jeu), et la question
// se ferme dès que tous les présents ont répondu. Niveaux : 1–3 faciles, 4–7 moyennes, 8–10 difficiles.
// Les questions et leur tirage sont dans ./grand-quiz/ ; les types des vues et du message dans @blink/shared.
import {
  GRAND_QUIZ_REPONSE_MS,
  ID_GRAND_QUIZ,
  type GainQuiz,
  type IndexChoixQuiz,
  type IssueMiniJeu,
  type MessageGrandQuiz,
  type VueTeleGrandQuiz,
  type VueTelephoneGrandQuiz,
} from "@blink/shared";
import type { BotMiniJeu, ContexteMiniJeu, IdJoueur, InstanceMiniJeu, MinuteurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { issueDuClassement } from "./classement.js";
import { dureeJeuManches } from "./manches.js";
import { S } from "./schema.js";
import { NOMS_CATEGORIES, type Niveau, type QuestionQuiz } from "./grand-quiz/question.js";
import { niveauDeLaQuestion, tirerQuestion } from "./grand-quiz/tirage.js";

const REGLE = "Quatre réponses, une seule juste\u00a0: plus tu réponds vite, plus tu marques.";
const RAPPEL = "Même règle\u00a0: juste et vite, c’est le plus de points.";
const DEPARTAGE = "À égalité\u00a0: le plus de bonnes réponses, puis les réponses les plus rapides.";
const PERSONNE = "Personne n’a trouvé de bonne réponse\u00a0: les plus rapides passent devant.";

const QUESTIONS = 10;
const ANNONCE_MS = 2_000;
const REVELATION_MS = 5_000;
const DUREE_JEU_S = dureeJeuManches(QUESTIONS, ANNONCE_MS + GRAND_QUIZ_REPONSE_MS + REVELATION_MS);

/** Ce que le jeu donne au bot et aux essais : jamais à un écran. `cle` rend chaque question reconnaissable. */
export interface ReponseGrandQuiz {
  cle: string;
  bonne: IndexChoixQuiz;
}

/** Chance d’un bot moyen de trouver, selon le niveau ; ± 0,1 selon sa force. */
const JUSTE_BOT: Record<Niveau, number> = { facile: 0.85, moyen: 0.6, difficile: 0.35 };

/**
 * Un bot lit, hésite, puis touche une réponse entre 1,5 et 13 s : la bonne avec une chance qui dépend du niveau de la
 * question (déduit de son numéro, comme pour le tirage), sinon une des trois autres. Sans la bonne réponse (simulateur),
 * il en prend une au hasard.
 */
const bot: BotMiniJeu<VueTelephoneGrandQuiz, MessageGrandQuiz, ReponseGrandQuiz> = {
  question: (vue) => (vue.etape === "question" && vue.maReponse === null ? `question-${vue.numero}` : null),
  repondre({ vue, reponse, niveau, alea }) {
    if (vue.etape !== "question") return [];
    const apresMs = alea.entier(1_500, 13_000);
    const question = vue.numero;
    if (reponse === undefined) return [{ apresMs, message: { reponse: alea.entier(0, 3) as IndexChoixQuiz, question } }];
    if (alea.suivant() < JUSTE_BOT[niveauDeLaQuestion(vue.numero, vue.total)] + (niveau - 0.5) * 0.2) return [{ apresMs, message: { reponse: reponse.bonne, question } }];
    return [{ apresMs, message: { reponse: ((reponse.bonne + alea.entier(1, 3)) % 4) as IndexChoixQuiz, question } }];
  },
};

interface Reponse {
  choix: IndexChoixQuiz;
  ms: number;
}

export const grandQuiz: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    absent: "dernier",
    id: ID_GRAND_QUIZ,
    nom: { fr: "Grand quiz" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 10,
    manches: QUESTIONS,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: DEPARTAGE },
    besoins: [],
    contenuRenouvelable: true,
    etiquettes: ["culture", "rapidite"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    const ids = ctx.joueurs.map((j) => j.id);
    const totaux = new Map<IdJoueur, number>(ids.map((id) => [id, 0]));
    const justes = new Map<IdJoueur, number>(ids.map((id) => [id, 0]));
    /** Temps de réponse cumulé ; une question sans réponse compte pour 15 s. */
    const temps = new Map<IdJoueur, number>(ids.map((id) => [id, 0]));
    const tableau = new Map<IdJoueur, number[]>(ids.map((id) => [id, []]));
    const posees = new Set<string>();
    const reponses = new Map<IdJoueur, Reponse>();
    let etape: "attente" | "annonce" | "question" | "revelation" | "fini" = "attente";
    let numero = 0;
    let question: QuestionQuiz | null = null;
    let ouverteA = 0;
    let fermeA = 0;
    let gains: GainQuiz[] = [];
    let minuteur: MinuteurMiniJeu | null = null;
    let classement: IdJoueur[] = ids;
    let issue: IssueMiniJeu = { gagnant: false, departage: PERSONNE };

    const plusTard = (ms: number, suite: () => void): void => {
      minuteur?.annuler();
      minuteur = ctx.horloge.apres(ms, suite);
    };
    const total = (id: IdJoueur): number => totaux.get(id) ?? 0;
    const classer = (): IdJoueur[] => ctx.classer(totaux, (a, b) => (justes.get(b) ?? 0) - (justes.get(a) ?? 0) || (temps.get(a) ?? 0) - (temps.get(b) ?? 0));
    const tete = (q: QuestionQuiz) => ({ numero, total: ctx.manches, categorie: NOMS_CATEGORIES[q.categorie], niveau: q.niveau });
    const posee = (q: QuestionQuiz) => ({ ...tete(q), enonce: q.enonce, support: q.support, choix: q.choix });

    // ---------- Vues ----------

    const vueTele = (): VueTeleGrandQuiz | null => {
      if (!question) return null;
      if (etape === "annonce") return { etape, ...tete(question) };
      if (etape === "question") return { etape, ...posee(question), ouverteA, fermeA, repondus: ids.filter((id) => reponses.has(id)), attendus: ids.filter((id) => !reponses.has(id) && ctx.presents().has(id)) };
      if (etape === "revelation") {
        const plusRapide = gains.filter((g) => g.juste).sort((a, b) => (a.ms ?? 0) - (b.ms ?? 0))[0]?.joueurId ?? null;
        return { etape, ...posee(question), bonne: question.bonne, gains, plusRapide, totaux: classer().map((joueurId) => ({ joueurId, points: total(joueurId) })) };
      }
      return null;
    };

    // Pendant la question, le téléphone ne reçoit ni `bonne` ni le support : seulement les choix et ce que ce joueur a pris.
    const vueTelephone = (id: IdJoueur): VueTelephoneGrandQuiz | null => {
      if (!question) return null;
      const { categorie } = tete(question);
      if (etape === "annonce") return { etape: "attente", numero, total: ctx.manches, categorie };
      if (etape === "question") return { etape, numero, total: ctx.manches, categorie, enonce: question.enonce, choix: question.choix, ouverteA, fermeA, maReponse: reponses.get(id)?.choix ?? null };
      if (etape === "revelation") {
        const g = gains.find((x) => x.joueurId === id);
        return { etape, bonne: question.bonne, maReponse: reponses.get(id)?.choix ?? null, juste: g?.juste ?? false, points: g?.points ?? 0, cumul: total(id) };
      }
      return null;
    };

    const montrerTele = (): void => {
      const v = vueTele();
      if (v) ctx.tele.afficher(v);
    };
    const montrerTelephone = (id: IdJoueur): void => {
      const v = vueTelephone(id);
      if (v) ctx.telephone(id).afficher(v);
    };
    const montrer = (): void => {
      montrerTele();
      for (const id of ids) montrerTelephone(id);
    };

    // ---------- Déroulement ----------

    const annoncer = (): void => {
      if (ctx.presents().size === 0) return ctx.signaler.jeuTermine();
      numero++;
      question = tirerQuestion(numero, ctx.manches, ctx.alea, question?.categorie ?? null, posees);
      posees.add(question.cle);
      reponses.clear();
      gains = [];
      etape = "annonce";
      montrer();
      plusTard(ANNONCE_MS, ouvrir);
    };

    const ouvrir = (): void => {
      etape = "question";
      ouverteA = ctx.horloge.maintenant();
      // Jamais au-delà de la fin imposée par le moteur, qui peut raccourcir la phase.
      fermeA = Math.min(ouverteA + GRAND_QUIZ_REPONSE_MS, ctx.finJeuA() ?? Number.POSITIVE_INFINITY);
      // Plus personne de présent à attendre (tous partis pendant l’annonce) : inutile de laisser courir les 15 s.
      if (toutLeMondeARepondu()) return fermer();
      montrer();
      plusTard(Math.max(0, fermeA - ouverteA), fermer);
    };

    // Les présents : humains connectés et bots. Un absent ne fait jamais attendre.
    const toutLeMondeARepondu = (): boolean => [...ctx.presents()].every((id) => reponses.has(id));

    /** Compte la question ouverte, une seule fois. Rien ne compte à l’entraînement. */
    const compter = (): void => {
      if (etape !== "question" || !question) return;
      const q = question;
      gains = ids.map((joueurId) => {
        const r = reponses.get(joueurId);
        const juste = r !== undefined && r.choix === q.bonne;
        const points = juste && !ctx.entrainement ? 100 + Math.round((50 * Math.max(0, GRAND_QUIZ_REPONSE_MS - r.ms)) / GRAND_QUIZ_REPONSE_MS) : 0;
        return { joueurId, juste, points, ms: r?.ms ?? null };
      });
      for (const { joueurId, juste, points, ms } of gains) {
        totaux.set(joueurId, total(joueurId) + points);
        if (juste) justes.set(joueurId, (justes.get(joueurId) ?? 0) + 1);
        temps.set(joueurId, (temps.get(joueurId) ?? 0) + (ms ?? GRAND_QUIZ_REPONSE_MS));
        tableau.get(joueurId)?.push(points);
      }
    };

    const fermer = (): void => {
      if (etape !== "question") return;
      compter();
      etape = "revelation";
      montrer();
      plusTard(REVELATION_MS, () => (numero >= ctx.manches ? ctx.signaler.jeuTermine() : annoncer()));
    };

    return {
      demarrerIntro() {
        const regle = ctx.dejaJoue ? RAPPEL : REGLE;
        const vueIntro: VueTeleGrandQuiz = { etape: "intro", regle, rappel: ctx.dejaJoue };
        ctx.tele.afficher(vueIntro);
        for (const id of ids) {
          const vue: VueTelephoneGrandQuiz = { etape: "intro", regle };
          ctx.telephone(id).afficher(vue);
        }
      },

      demarrerJeu() {
        annoncer();
      },

      recevoir(joueur, message) {
        if (!ids.includes(joueur)) return undefined;
        const { reponse, question: pour } = (message ?? {}) as { reponse?: unknown; question?: unknown };
        if (typeof reponse !== "number" || !Number.isInteger(reponse) || reponse < 0 || reponse > 3 || typeof pour !== "number") return "Choisis une des quatre réponses.";
        if (etape === "annonce" || etape === "attente") return "Attends la question.";
        if (etape !== "question" || ctx.horloge.maintenant() >= fermeA) return "Trop tard\u00a0: la question est finie.";
        // Un appui resté en route d’une autre question : ignoré sans rien dire.
        if (pour !== numero) return undefined;
        if (reponses.has(joueur)) return "Tu as déjà répondu.";
        reponses.set(joueur, { choix: reponse as IndexChoixQuiz, ms: ctx.horloge.maintenant() - ouverteA });
        if (toutLeMondeARepondu()) fermer();
        else {
          montrerTele();
          montrerTelephone(joueur);
        }
        return undefined;
      },

      joueurDeconnecte() {
        // Le moteur a déjà retiré le joueur de ctx.presents().
        if (etape !== "question") return;
        if (toutLeMondeARepondu()) fermer();
        else montrerTele();
      },

      joueurReconnecte(joueur) {
        montrerTelephone(joueur);
        if (etape === "question") montrerTele();
      },

      bonneReponse: (): ReponseGrandQuiz | undefined => (etape === "question" && question ? { cle: question.cle, bonne: question.bonne } : undefined),

      terminer(): ResultatMiniJeu {
        // Coupé en pleine question : les réponses déjà données comptent.
        compter();
        etape = "fini";
        minuteur?.annuler();
        classement = classer();
        issue = issueDuClassement(totaux, ids.length, { regle: DEPARTAGE, personne: PERSONNE });
        return {
          classement,
          stats: Object.fromEntries(classement.map((id) => [id, { points: total(id), justes: justes.get(id) ?? 0 }])),
          faitsMarquants: [],
        };
      },

      demarrerResultats() {
        const vueFin: VueTeleGrandQuiz = {
          etape: "resultats",
          classement: classement.map((joueurId) => ({ joueurId, points: total(joueurId) })),
          tableau: classement.map((joueurId) => ({ joueurId, points: tableau.get(joueurId) ?? [] })),
          issue,
        };
        ctx.tele.afficher(vueFin);
        classement.forEach((id, i) => {
          const vue: VueTelephoneGrandQuiz = { etape: "resultats", rang: i + 1, cumul: total(id), issue };
          ctx.telephone(id).afficher(vue);
        });
      },

      detruire() {
        etape = "fini";
        minuteur?.annuler();
        reponses.clear();
      },
    };
  },

  messages: S.objet({ reponse: S.entier(0, 3), question: S.entier(1, 100) }),

  bot,
};
