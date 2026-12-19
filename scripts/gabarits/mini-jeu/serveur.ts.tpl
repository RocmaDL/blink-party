// Créé par « npm run nouveau-mini-jeu » : module serveur du mini-jeu « __NOM__ ».
// Contrat : ./contrat.ts (repris de game-design/08-contrat-mini-jeu.md). Guide : docs/ajouter-un-mini-jeu.md.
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
import { Alea } from "../moteur/alea.js";
import type { ContexteMiniJeu, IdJoueur, InstanceMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";

// TODO : durées de la phase jeu (≤ 150 s) et totale intro et résultats compris (≤ 240 s).
const DUREE_JEU_S = 30;
// TODO : la règle tient en UNE phrase, le rappel (déjà joué) est plus court encore.
const REGLE = "Devine le nombre caché : le plus proche l’emporte.";
const RAPPEL = "Même règle : le plus proche l’emporte.";

interface Reponse {
  valeur: number;
  heure: number;
}

export const __CAMEL__: ModuleMiniJeu = {
  declaration: {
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
    // Un mini-jeu qui déclare un besoin n’est pas tiré pour l’instant.
    besoins: [],
    contenuRenouvelable: true,
    etiquettes: [],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    // Tout hasard dérive de la graine du moteur, jamais de Math.random().
    const alea = new Alea(ctx.graine);
    const cible = __UPPER___MIN + Math.floor(alea.suivant() * (__UPPER___MAX - __UPPER___MIN + 1));
    const reponses = new Map<IdJoueur, Reponse>();
    const connectes = new Set(ctx.joueurs.filter((j) => j.connecte).map((j) => j.id));
    const ids = ctx.joueurs.map((j) => j.id);
    let phaseJeu = false;
    let finA = 0;
    let resultat: ResultatMiniJeu | null = null;

    const ecartDe = (id: IdJoueur): number | null => {
      const r = reponses.get(id);
      return r ? Math.abs(r.valeur - cible) : null;
    };

    // Un joueur déconnecté ne doit jamais bloquer la phase : on n’attend que les connectés.
    const toutLeMondeARepondu = (): boolean => [...connectes].every((id) => reponses.has(id));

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
        finA = ctx.horloge.maintenant() + DUREE_JEU_S * 1000;
        afficherJeu();
        if (connectes.size === 0) ctx.signaler.jeuTermine();
      },

      // TODO : valider ICI tout ce qui vient d’un téléphone (on ne fait jamais confiance au message).
      // Renvoyer un texte en français pour refuser (il est affiché au joueur), ou rien pour ignorer.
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

      joueurDeconnecte(joueur) {
        connectes.delete(joueur);
        if (phaseJeu && toutLeMondeARepondu()) ctx.signaler.jeuTermine();
      },

      joueurReconnecte(joueur) {
        connectes.add(joueur);
        if (phaseJeu) afficherJeu();
      },

      // Fin de la phase jeu (naturelle ou forcée par le temps) : classement COMPLET, sans ex æquo.
      // TODO : adapter le tri à votre règle, en gardant un départage total (dernier recours : l’identifiant).
      terminer(): ResultatMiniJeu {
        phaseJeu = false;
        const ordre = [...ids].sort((a, b) => {
          const ra = reponses.get(a);
          const rb = reponses.get(b);
          if (!ra && !rb) return a < b ? -1 : 1; // sans réponse : départage stable
          if (!ra) return 1; // pas de réponse : derrière
          if (!rb) return -1;
          const ecart = Math.abs(ra.valeur - cible) - Math.abs(rb.valeur - cible);
          if (ecart !== 0) return ecart;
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
        connectes.clear();
      },
    };
  },

  // Mode test : ce qu’un bot envoie pendant la phase jeu. `alea` renvoie un réel dans [0, 1[.
  // Rappelé à chaque nouvelle vue du bot (`vue`) ; renvoyer `undefined` = ne rien envoyer.
  // TODO : lire `vue` pour ne renvoyer que ce qu’un vrai joueur pourrait envoyer (ici : un seul envoi).
  messageBot: (alea, _joueur, vue) => (vue === undefined ? undefined : { valeur: __UPPER___MIN + Math.floor(alea() * (__UPPER___MAX - __UPPER___MIN + 1)) }),
};
