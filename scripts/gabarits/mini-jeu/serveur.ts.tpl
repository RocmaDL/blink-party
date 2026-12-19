// Créé par « npm run nouveau-mini-jeu » : module serveur du mini-jeu « __NOM__ ».
// Contrat v1 : ./contrat.ts et ./README.md (interface complète). Guide : docs/ajouter-un-mini-jeu.md.
// Un mini-jeu JOUE ; le moteur décide de ce que ça rapporte. Il ne touche jamais aux pièces, Blinks, objets ni au plateau.
//
// Gabarit de départ : une cible secrète tirée de la graine, chacun envoie un entier, le plus proche l’emporte.
// TODO : remplacer cette règle par la vôtre (garder la structure : intro, jeu, terminer, résultats).
import {
  ID___UPPER__,
  __UPPER___MAX,
  __UPPER___MIN,
  type VueTele__PASCAL__,
  type VueTelephone__PASCAL__,
} from "@blink/shared";
import type { ContexteMiniJeu, IdJoueur, InstanceMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { S } from "./schema.js";

// TODO : durées de la phase jeu (≤ 150 s) et totale intro et résultats compris (≤ 240 s).
const DUREE_JEU_S = 30;
// TODO : la règle tient en UNE phrase, le rappel (déjà joué) est plus court encore.
const REGLE = "Devine le nombre caché : le plus proche l’emporte.";
const RAPPEL = "Même règle : le plus proche l’emporte.";

interface Reponse {
  valeur: number;
  heure: number;
}

export const __CAMEL__: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    // Joueur absent : classé « dernier » (défaut) ou « valeur_par_defaut » si le jeu lui applique une réponse neutre.
    absent: "dernier",
    id: ID___UPPER__,
    nom: { fr: "__NOM__" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    // TODO : 3 à 8 joueurs (assumez un minimum et un maximum si votre jeu l’exige).
    joueursMin: 3,
    joueursMax: 8,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: 90,
    retourAutorise: true,
    // TODO : le départage est écrit ici ET appliqué dans terminer().
    regleDepartage: { fr: "En cas d’égalité, celui qui a répondu le premier." },
    // TODO : « audioTele », « saisieTexte », « camera », « micro » ou « capteurs » si nécessaire.
    // Le jeu n’est tiré que si l’hôte couvre tous ses besoins (aujourd’hui : audioTele et saisieTexte).
    besoins: [],
    contenuRenouvelable: true,
    etiquettes: [],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    // Tout hasard passe par ctx.alea (dérivé de la graine du moteur), jamais Math.random().
    const cible = ctx.alea.entier(__UPPER___MIN, __UPPER___MAX);
    const reponses = new Map<IdJoueur, Reponse>();
    const ids = ctx.joueurs.map((j) => j.id);
    let phaseJeu = false;
    let finA = 0;
    let resultat: ResultatMiniJeu | null = null;

    const ecartDe = (id: IdJoueur): number | null => {
      const r = reponses.get(id);
      return r ? Math.abs(r.valeur - cible) : null;
    };

    // Un joueur déconnecté ou un bot passif ne doit jamais bloquer la phase : on n’attend que ctx.presents().
    const toutLeMondeARepondu = (): boolean => [...ctx.presents()].every((id) => reponses.has(id));

    const afficherJeu = (): void => {
      const vueTele: VueTele__PASCAL__ = {
        etape: "jeu",
        finA,
        repondus: ids.filter((id) => reponses.has(id)),
        attendus: ids.filter((id) => !reponses.has(id)),
      };
      ctx.tele.afficher(vueTele);
      for (const id of ids) {
        const vue: VueTelephone__PASCAL__ = {
          etape: "saisie",
          finA,
          min: __UPPER___MIN,
          max: __UPPER___MAX,
          valeurEnvoyee: reponses.get(id)?.valeur ?? null,
        };
        ctx.telephone(id).afficher(vue);
      }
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
        phaseJeu = true;
        // Fin réelle imposée par le moteur (jamais « maintenant + durée » : le moteur peut raccourcir).
        finA = ctx.finJeuA() ?? ctx.horloge.maintenant() + DUREE_JEU_S * 1000;
        afficherJeu();
        if (ctx.presents().size === 0) ctx.signaler.jeuTermine();
      },

      // Le cœur a déjà vérifié la forme (schéma `messages`), la taille et le débit. Reste à valider ICI les règles du
      // jeu. Renvoyer un texte en français pour refuser (il est affiché au joueur), ou rien pour ignorer.
      recevoir(joueur, message) {
        if (!phaseJeu) return "Le jeu n’est pas en cours.";
        if (!ids.includes(joueur)) return undefined;
        if (reponses.has(joueur)) return "Tu as déjà répondu.";
        const valeur = (message as { valeur?: unknown } | null)?.valeur;
        if (typeof valeur !== "number" || !Number.isInteger(valeur) || valeur < __UPPER___MIN || valeur > __UPPER___MAX) {
          return `Entre un nombre entier entre ${__UPPER___MIN} et ${__UPPER___MAX}.`;
        }
        reponses.set(joueur, { valeur, heure: ctx.horloge.maintenant() });
        afficherJeu();
        if (toutLeMondeARepondu()) ctx.signaler.jeuTermine();
        return undefined;
      },

      joueurDeconnecte() {
        // Le moteur a déjà retiré le joueur de ctx.presents().
        if (phaseJeu && toutLeMondeARepondu()) ctx.signaler.jeuTermine();
      },

      joueurReconnecte() {
        if (phaseJeu) afficherJeu();
      },

      // Fin de la phase jeu (naturelle ou forcée par le temps) : classement COMPLET, sans ex æquo.
      // TODO : adapter le tri à votre règle, en gardant un départage total (dernier recours : l’identifiant).
      terminer(): ResultatMiniJeu {
        phaseJeu = false;
        // Meilleur score = plus petit écart ; sans réponse : absent de `scores`, donc derrière tout le monde.
        const scores = new Map<IdJoueur, number>();
        for (const id of ids) {
          const e = ecartDe(id);
          if (e !== null) scores.set(id, -e);
        }
        const ordre = ctx.classer(scores, (a, b) => {
          const ra = reponses.get(a);
          const rb = reponses.get(b);
          if (!ra || !rb) return a < b ? -1 : 1; // sans réponse : départage stable par identifiant
          return ra.heure !== rb.heure ? ra.heure - rb.heure : a < b ? -1 : 1; // égalité : le plus rapide, puis l’identifiant
        });
        resultat = {
          classement: ordre,
          stats: Object.fromEntries(ordre.map((id) => [id, { ecart: ecartDe(id) ?? -1 }])),
          faitsMarquants: [`Le nombre caché était ${cible}.`],
        };
        return resultat;
      },

      // Résultats de 15 s au plus.
      demarrerResultats() {
        const classement = resultat?.classement ?? ids;
        const vueTele: VueTele__PASCAL__ = {
          etape: "resultats",
          cible,
          classement: classement.map((id) => ({ joueurId: id, valeur: reponses.get(id)?.valeur ?? null, ecart: ecartDe(id) })),
          faitsMarquants: resultat?.faitsMarquants ?? [],
        };
        ctx.tele.afficher(vueTele);
        classement.forEach((id, i) => {
          const vue: VueTelephone__PASCAL__ = {
            etape: "resultats",
            rang: i + 1,
            cible,
            maReponse: reponses.get(id)?.valeur ?? null,
            ecart: ecartDe(id),
          };
          ctx.telephone(id).afficher(vue);
        });
      },

      // Libère minuteurs et ressources. Appelé quoi qu’il arrive.
      detruire() {
        phaseJeu = false;
        reponses.clear();
      },
    };
  },

  // Schéma des messages d’un téléphone : vérifié par le cœur AVANT `recevoir` (avec 2 Ko et 10 messages par seconde au plus).
  // Objets, chaînes bornées, nombres bornés, énumérations, tableaux bornés : voir ./schema.ts.
  messages: S.objet({ valeur: S.nombre(-1e9, 1e9) }),

  // Stratégie des bots : plusieurs messages possibles, délais en ms depuis le début du jeu. Sans stratégie, le bot
  // est « passif » (il ne joue pas et ctx.presents() l’exclut). Ne renvoyer que ce qu’un vrai joueur enverrait.
  strategieBot: ({ alea, dureeJeuMs }) => [
    { apresMs: alea.entier(1000, Math.max(2000, Math.min(dureeJeuMs * 0.6, 20_000))), message: { valeur: alea.entier(__UPPER___MIN, __UPPER___MAX) } },
  ],
};
