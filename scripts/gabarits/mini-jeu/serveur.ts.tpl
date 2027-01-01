// Créé par « npm run nouveau-mini-jeu » : module serveur du mini-jeu « __NOM__ ».
// Contrat : docs/mini-jeux/README.md. Critères de qualité : docs/mini-jeux/normes.md.
// Un mini-jeu JOUE ; le moteur décide de ce que ça rapporte. Il ne touche jamais aux pièces, Blinks, objets ni au plateau.
//
// Jeu d’exemple : la télé montre une addition, chacun envoie le total, les trois plus proches marquent des points. Six
// questions, et la dernière compte double. À l’entraînement (`ctx.entrainement`), une seule, pour de faux.
// TODO : remplacer ce jeu par le tien (garder la structure : bot, intro, jeu, terminer, résultats).
import {
  ID___UPPER__,
  __UPPER___MAX,
  __UPPER___MIN,
  type IssueMiniJeu,
  type Message__PASCAL__,
  type Tour__PASCAL__,
  type VueTele__PASCAL__,
  type VueTelephone__PASCAL__,
} from "@blink/shared";
import type { BotMiniJeu, ContexteMiniJeu, IdJoueur, InstanceMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { issueDuClassement } from "./classement.js";
import { ACTION_MIN_MS, avancementManche, derniereManche, dureeJeuManches } from "./manches.js";
import { S } from "./schema.js";

// TODO : nombre de questions. Peu, et chacune prend son temps : 60 s au moins pour répondre, et on passe à la suite dès que
// tout le monde a répondu. `dureeJeuManches` en tire le garde-fou à déclarer.
const QUESTIONS = 6;
const QUESTION_MS = ACTION_MIN_MS;
const REVELATION_MS = 5_000;
const DUREE_JEU_S = dureeJeuManches(QUESTIONS, QUESTION_MS + REVELATION_MS);
/** Points du plus proche, du deuxième et du troisième. Doublés à la dernière question : on peut encore repasser devant. */
const POINTS = [3, 2, 1];
// TODO : la règle tient en une phrase, le rappel (jeu déjà joué) est plus court encore.
const REGLE = "Additionne les nombres de la télé\u00a0: les plus proches marquent des points.";
const RAPPEL = "Même règle\u00a0: les totaux les plus proches marquent.";
// TODO : ces deux phrases s’affichent à la fin, à égalité et quand personne n’a marqué.
const DEPARTAGE = "En cas d’égalité, celui qui a le plus de totaux justes, puis un tirage au sort.";
const PERSONNE = "Personne n’a marqué\u00a0: rangs tirés au sort.";

interface Reponse {
  valeur: number;
  heure: number;
}

interface Question {
  nombres: number[];
  total: number;
  derniere: boolean;
  finA: number;
  reponses: Map<IdJoueur, Reponse>;
}

/**
 * Comment un bot joue à TON jeu. C’est à toi de l’écrire : le serveur ne sait pas y jouer.
 *
 * - `question(vue)` lit la vue du téléphone du bot et rend un repère quand il doit jouer (« manche-2 »), sinon `null`.
 * - `repondre(ctx)` rend, pour cette question, les messages que son téléphone enverrait (même forme que les tiens) et
 *   leur délai. `ctx.reponse` est ta `bonneReponse()` : sers-t’en pour trouver PARFOIS, selon `ctx.niveau` (0 à 1, fixe
 *   pour la partie). Le bot ne voit pas les choix des autres. Hasard : `ctx.alea` seulement.
 *
 * Ici : 4 à 16 s pour calculer. Il tombe juste une fois sur trois s’il est faible, deux fois sur trois s’il est fort ;
 * sinon il se trompe de 1 à 15. Sans la bonne réponse (simulateur), il dit un nombre au hasard.
 * TODO : écrire le bot de ton jeu, avec des délais et des erreurs de joueur.
 */
const bot: BotMiniJeu<VueTelephone__PASCAL__, Message__PASCAL__, number> = {
  question: (vue) => (vue.etape === "saisie" && vue.valeurEnvoyee === null ? `question-${vue.manche}` : null),
  repondre({ vue, reponse, niveau, alea }) {
    if (vue.etape !== "saisie") return [];
    const apresMs = alea.entier(4_000, 16_000);
    if (reponse === undefined) return [{ apresMs, message: { manche: vue.manche, valeur: alea.entier(vue.min, vue.max) } }];
    const juste = alea.suivant() < 1 / 3 + niveau / 3;
    const erreur = juste ? 0 : alea.entier(1, 15) * (alea.suivant() < 0.5 ? -1 : 1);
    return [{ apresMs, message: { manche: vue.manche, valeur: Math.min(vue.max, Math.max(vue.min, reponse + erreur)) } }];
  },
};

export const __CAMEL__: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    // Joueur absent : classé « dernier » (défaut) ou « valeur_par_defaut » si le jeu lui applique une réponse neutre.
    absent: "dernier",
    id: ID___UPPER__,
    nom: { fr: "__NOM__" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    // TODO : 3 à 10 joueurs (ou un minimum et un maximum que ton jeu assume).
    joueursMin: 3,
    joueursMax: 10,
    manches: QUESTIONS,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30, // l’explication (15 s) et les résultats (15 s)
    retourAutorise: true,
    regleDepartage: { fr: DEPARTAGE },
    // TODO : « audioTele », « saisieTexte », « camera », « micro » ou « capteurs » si nécessaire.
    // Le jeu n’est tiré que si l’hôte couvre tous ses besoins (aujourd’hui : audioTele et saisieTexte).
    besoins: [],
    contenuRenouvelable: true,
    etiquettes: [],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    const ids = ctx.joueurs.map((j) => j.id);
    const questions: Question[] = [];
    const scores = new Map<IdJoueur, number>(); // seulement ceux qui ont marqué
    const justes = new Map<IdJoueur, number>();
    let etape: "attente" | "question" | "revelation" | "fini" = "attente";
    let minuteur: { annuler(): void } | null = null;
    let classement: IdJoueur[] = ids;
    let issue: IssueMiniJeu = { gagnant: false, departage: PERSONNE };

    const courante = (): Question | undefined => questions.at(-1);
    const enTete = (q: Question): Tour__PASCAL__ => ({ manche: questions.length, manches: ctx.manches, derniere: q.derniere });

    /** Réponses de la question, de la plus proche à la plus lointaine, puis ceux qui n’ont rien envoyé. */
    const depouiller = (q: Question) =>
      ids
        .map((id) => ({ joueurId: id, reponse: q.reponses.get(id) }))
        .map(({ joueurId, reponse }) => ({ joueurId, valeur: reponse?.valeur ?? null, ecart: reponse ? Math.abs(reponse.valeur - q.total) : null, heure: reponse?.heure ?? 0 }))
        .sort((a, b) => (a.ecart ?? Infinity) - (b.ecart ?? Infinity) || a.heure - b.heure)
        .map(({ joueurId, valeur, ecart }, i) => ({ joueurId, valeur, ecart, points: ecart === null ? 0 : (POINTS[i] ?? 0) * (q.derniere ? 2 : 1) }));

    // On n’attend que ctx.presents() : un joueur déconnecté ne bloque jamais la question.
    const toutLeMondeARepondu = (): boolean => [...ctx.presents()].every((id) => courante()?.reponses.has(id));

    const afficher = (): void => {
      const q = courante();
      if (!q) return;
      if (etape === "question") {
        const vueTele: VueTele__PASCAL__ = {
          etape: "jeu",
          ...enTete(q),
          finA: q.finA,
          nombres: q.nombres,
          repondus: ids.filter((id) => q.reponses.has(id)),
          attendus: ids.filter((id) => !q.reponses.has(id)),
        };
        ctx.tele.afficher(vueTele);
        for (const id of ids) {
          const vue: VueTelephone__PASCAL__ = {
            etape: "saisie",
            ...enTete(q),
            finA: q.finA,
            min: __UPPER___MIN,
            max: __UPPER___MAX,
            valeurEnvoyee: q.reponses.get(id)?.valeur ?? null,
          };
          ctx.telephone(id).afficher(vue);
        }
      } else if (etape === "revelation") {
        const reponses = depouiller(q);
        const vueTele: VueTele__PASCAL__ = { etape: "revelation", ...enTete(q), nombres: q.nombres, total: q.total, reponses };
        ctx.tele.afficher(vueTele);
        for (const { joueurId, ecart, points } of reponses) {
          const vue: VueTelephone__PASCAL__ = { etape: "revelation", ...enTete(q), total: q.total, ecart, points, score: scores.get(joueurId) ?? 0 };
          ctx.telephone(joueurId).afficher(vue);
        }
      }
    };

    /** Question suivante, ou fin du jeu après la dernière (et tout de suite s’il n’y a plus personne à attendre). */
    const suite = (): void => {
      if (derniereManche(ctx, questions.length) || ctx.presents().size === 0) {
        etape = "fini";
        ctx.signaler.jeuTermine();
        return;
      }
      // Tout hasard passe par ctx.alea (dérivé de la graine du moteur), jamais Math.random().
      const numero = questions.length + 1;
      // TODO : ce qui fait monter ta partie. Ici, trois nombres à additionner au début, puis quatre, puis cinq. À
      // l’entraînement, l’avancement reste à 0 : la question est facile.
      const combien = 3 + Math.floor(avancementManche(ctx, numero) * 2.99);
      const nombres = Array.from({ length: combien }, () => ctx.alea.entier(6, Math.floor(__UPPER___MAX / combien) - 2));
      const maintenant = ctx.horloge.maintenant();
      questions.push({
        nombres,
        total: nombres.reduce((somme, n) => somme + n, 0),
        derniere: !ctx.entrainement && derniereManche(ctx, numero), // rien ne compte double à l’entraînement
        // Jamais au-delà de la fin imposée par le moteur, qui peut raccourcir la phase.
        finA: Math.min(maintenant + QUESTION_MS, ctx.finJeuA() ?? Infinity),
        reponses: new Map(),
      });
      etape = "question";
      afficher();
      minuteur = ctx.horloge.apres(QUESTION_MS, reveler);
    };

    const compter = (q: Question): void => {
      for (const { joueurId, ecart, points } of depouiller(q)) {
        if (points > 0) scores.set(joueurId, (scores.get(joueurId) ?? 0) + points);
        if (ecart === 0) justes.set(joueurId, (justes.get(joueurId) ?? 0) + 1);
      }
    };

    const reveler = (): void => {
      const q = courante();
      if (etape !== "question" || !q) return;
      minuteur?.annuler();
      compter(q);
      etape = "revelation";
      afficher();
      minuteur = ctx.horloge.apres(REVELATION_MS, suite);
    };

    return {
      demarrerIntro() {
        const regle = ctx.dejaJoue ? RAPPEL : REGLE; // intro de 15 s au plus ; rappel court si déjà joué
        const vueTele: VueTele__PASCAL__ = { etape: "intro", regle, rappel: ctx.dejaJoue };
        ctx.tele.afficher(vueTele);
        for (const id of ids) {
          const vue: VueTelephone__PASCAL__ = { etape: "intro", regle };
          ctx.telephone(id).afficher(vue);
        }
      },

      demarrerJeu() {
        suite();
      },

      // Le cœur a déjà vérifié la forme (schéma `messages`), la taille et le débit. Reste à valider ICI les règles du
      // jeu. Renvoyer un texte en français pour refuser (il est affiché au joueur), ou rien pour ignorer.
      recevoir(joueur, message) {
        const q = courante();
        if (!ids.includes(joueur)) return undefined;
        const { manche, valeur } = (message ?? {}) as { manche?: unknown; valeur?: unknown };
        if (etape !== "question" || !q || manche !== questions.length) return "Trop tard\u00a0: la question est finie.";
        if (q.reponses.has(joueur)) return "Tu as déjà répondu.";
        if (typeof valeur !== "number" || !Number.isInteger(valeur) || valeur < __UPPER___MIN || valeur > __UPPER___MAX) {
          return `Entre un nombre entier entre ${__UPPER___MIN} et ${__UPPER___MAX}.`;
        }
        q.reponses.set(joueur, { valeur, heure: ctx.horloge.maintenant() });
        afficher();
        if (toutLeMondeARepondu()) reveler();
        return undefined;
      },

      joueurDeconnecte() {
        // Le moteur a déjà retiré le joueur de ctx.presents().
        if (etape === "question" && toutLeMondeARepondu()) reveler();
      },

      joueurReconnecte() {
        afficher();
      },

      // La réponse de la question en cours, donnée au bot et aux essais, jamais à un écran.
      bonneReponse: () => (etape === "question" ? courante()?.total : undefined),

      // Fin de la phase jeu (naturelle ou forcée par le temps) : classement complet, sans ex æquo.
      // TODO : adapter les scores à ta règle, le départage à ce qu’annonce DEPARTAGE.
      terminer(): ResultatMiniJeu {
        minuteur?.annuler();
        // Coupé en pleine question : elle compte, avec les réponses déjà reçues.
        const q = courante();
        if (etape === "question" && q) compter(q);
        etape = "fini";
        // Qui n’a rien marqué est absent de `scores`, donc derrière. Rendre 0 laisse ctx.classer tirer au sort.
        classement = ctx.classer(scores, (a, b) => (justes.get(b) ?? 0) - (justes.get(a) ?? 0));
        issue = issueDuClassement(scores, ids.length, { regle: DEPARTAGE, personne: PERSONNE });
        return {
          classement,
          stats: Object.fromEntries(classement.map((id) => [id, { score: scores.get(id) ?? 0, justes: justes.get(id) ?? 0 }])),
          faitsMarquants: [`${justes.size} ${justes.size > 1 ? "joueurs sont tombés" : "joueur est tombé"} juste au moins une fois.`],
        };
      },

      // Résultats de 15 s au plus.
      demarrerResultats() {
        const vueTele: VueTele__PASCAL__ = {
          etape: "resultats",
          classement: classement.map((id) => ({ joueurId: id, score: scores.get(id) ?? 0 })),
          issue,
        };
        ctx.tele.afficher(vueTele);
        classement.forEach((id, i) => {
          const vue: VueTelephone__PASCAL__ = { etape: "resultats", rang: i + 1, score: scores.get(id) ?? 0, issue };
          ctx.telephone(id).afficher(vue);
        });
      },

      // Libère minuteurs et ressources. Appelé quoi qu’il arrive.
      detruire() {
        minuteur?.annuler();
        etape = "fini";
        questions.length = 0;
      },
    };
  },

  // Schéma des messages d’un téléphone : vérifié par le cœur AVANT `recevoir` (avec 2 Ko et 10 messages par seconde au plus).
  // Objets, chaînes bornées, nombres bornés, énumérations, tableaux bornés : voir ./schema.ts.
  messages: S.objet({ manche: S.entier(1, 200), valeur: S.nombre(-1e9, 1e9) }),

  bot,
};
