// Mini-jeu de démonstration « Compte juste » (game-design/08-contrat-mini-jeu.md, section 7).
// Règle : « Combien de pièces y a-t-il dans le pot ? Le plus proche gagne. » Aucun réflexe, 45 s de jeu.
// Les types des vues et des messages sont dans @blink/shared (mini-jeux/compte-juste.ts).
import {
  COMPTE_JUSTE_MAX,
  COMPTE_JUSTE_MIN,
  ID_COMPTE_JUSTE,
  type VueTeleCompteJuste,
  type VueTelephoneCompteJuste,
} from "@blink/shared";
import type { ContexteMiniJeu, IdJoueur, InstanceMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { S } from "./schema.js";

const DUREE_JEU_S = 45;
const REGLE = "Devine le nombre de pièces dans le pot : le plus proche gagne.";
const RAPPEL = "Même règle : le plus proche du bon nombre l’emporte.";

interface Reponse {
  valeur: number;
  heure: number;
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
    joueursMax: 8,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: 120,
    retourAutorise: true,
    regleDepartage: { fr: "En cas d’égalité, celui qui a répondu le premier." },
    besoins: [],
    contenuRenouvelable: true,
    etiquettes: ["estimation"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    // Hasard dérivé de la graine du moteur (ctx.alea), jamais Math.random().
    const vraiNombre = ctx.alea.entier(20, 199);
    const reponses = new Map<IdJoueur, Reponse>();
    const ids = ctx.joueurs.map((j) => j.id);
    let phaseJeu = false;
    let finA = 0;
    let resultat: ResultatMiniJeu | null = null;

    const ecartDe = (id: IdJoueur): number | null => {
      const r = reponses.get(id);
      return r ? Math.abs(r.valeur - vraiNombre) : null;
    };

    const afficherJeu = (): void => {
      const vueTele: VueTeleCompteJuste = {
        etape: "jeu",
        finA,
        repondus: ids.filter((id) => reponses.has(id)),
        attendus: ids.filter((id) => !reponses.has(id)),
      };
      ctx.tele.afficher(vueTele);
      for (const id of ids) {
        const vue: VueTelephoneCompteJuste = {
          etape: "saisie",
          finA,
          min: COMPTE_JUSTE_MIN,
          max: COMPTE_JUSTE_MAX,
          valeurEnvoyee: reponses.get(id)?.valeur ?? null,
        };
        ctx.telephone(id).afficher(vue);
      }
    };

    // Les présents : humains connectés et bots qui ont une stratégie (un bot passif ne fait pas attendre).
    const toutLeMondeARepondu = (): boolean => [...ctx.presents()].every((id) => reponses.has(id));

    return {
      demarrerIntro() {
        const vueTele: VueTeleCompteJuste = { etape: "intro", regle: ctx.dejaJoue ? RAPPEL : REGLE, rappel: ctx.dejaJoue };
        ctx.tele.afficher(vueTele);
        for (const id of ids) {
          const vue: VueTelephoneCompteJuste = { etape: "intro", regle: ctx.dejaJoue ? RAPPEL : REGLE };
          ctx.telephone(id).afficher(vue);
        }
      },

      demarrerJeu() {
        phaseJeu = true;
        // Fin réelle imposée par le moteur (elle peut être plus courte que DUREE_JEU_S).
        finA = ctx.finJeuA() ?? ctx.horloge.maintenant() + DUREE_JEU_S * 1000;
        afficherJeu();
        if (ctx.presents().size === 0) ctx.signaler.jeuTermine();
      },

      recevoir(joueur, message) {
        if (!phaseJeu) return "Le jeu n’est pas en cours.";
        if (!ids.includes(joueur)) return undefined;
        if (reponses.has(joueur)) return "Tu as déjà répondu.";
        const valeur = (message as { valeur?: unknown } | null)?.valeur;
        if (typeof valeur !== "number" || !Number.isInteger(valeur) || valeur < COMPTE_JUSTE_MIN || valeur > COMPTE_JUSTE_MAX) {
          return `Entre un nombre entier entre ${COMPTE_JUSTE_MIN} et ${COMPTE_JUSTE_MAX}.`;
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

      terminer(): ResultatMiniJeu {
        phaseJeu = false;
        // Meilleur score = plus petit écart ; sans réponse : derrière (absent de `scores`).
        const scores = new Map<IdJoueur, number>();
        for (const id of ids) {
          const e = ecartDe(id);
          if (e !== null) scores.set(id, -e);
        }
        const ordre = ctx.classer(scores, (a, b) => {
          const ra = reponses.get(a);
          const rb = reponses.get(b);
          if (!ra || !rb) return a < b ? -1 : 1; // pas de réponse : départage stable par identifiant
          return ra.heure - rb.heure; // égalité d’écart : le plus rapide
        });
        resultat = {
          classement: ordre,
          stats: Object.fromEntries(ordre.map((id) => [id, { ecart: ecartDe(id) ?? -1 }])),
          faitsMarquants: [`Le bon nombre était ${vraiNombre}.`],
        };
        return resultat;
      },

      demarrerResultats() {
        const classement = resultat?.classement ?? ids;
        const vueTele: VueTeleCompteJuste = {
          etape: "resultats",
          bonNombre: vraiNombre,
          classement: classement.map((id) => ({ joueurId: id, valeur: reponses.get(id)?.valeur ?? null, ecart: ecartDe(id) })),
          faitsMarquants: resultat?.faitsMarquants ?? [],
        };
        ctx.tele.afficher(vueTele);
        classement.forEach((id, i) => {
          const vue: VueTelephoneCompteJuste = {
            etape: "resultats",
            rang: i + 1,
            bonNombre: vraiNombre,
            maReponse: reponses.get(id)?.valeur ?? null,
            ecart: ecartDe(id),
          };
          ctx.telephone(id).afficher(vue);
        });
      },

      detruire() {
        phaseJeu = false;
        reponses.clear();
      },
    };
  },

  // Les messages des téléphones : un objet { valeur } (la valeur est contrôlée plus finement par le jeu).
  messages: S.objet({ valeur: S.nombre(-1e9, 1e9) }),

  // Un bot devine au hasard dans la fourchette réaliste du pot, un peu après le début du jeu.
  strategieBot: ({ alea, dureeJeuMs }) => [
    { apresMs: alea.entier(1000, Math.max(2000, Math.min(dureeJeuMs * 0.6, 20_000))), message: { valeur: alea.entier(20, 199) } },
  ],
};
