// EXEMPLE (rendu « iframe ») : « Cibles ». Des cibles apparaissent à des endroits et des instants tirés de la graine ;
// chaque joueur touche celles qu’il voit, le plus vite possible (de 10 à 20 points par cible, le double à la dernière
// vague). L’écran de jeu est un
// petit jeu HTML/canvas qui vit dans une iframe (apps/web/exemples/cibles/index.html) et parle au cœur par le SDK
// `blink-hote.js`. Ce module serveur est identique à celui d’un jeu React : seul le dessin change.
//
// NON enregistré en production : il n’entre au registre que si `BLINK_MINI_JEUX_EXEMPLES=1` (voir ../index.ts), et la
// page /dev/mini-jeu le propose toujours. Voir docs/mini-jeux/README.md.
import type { BotMiniJeu, ContexteMiniJeu, IdJoueur, InstanceMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "../contrat.js";
import { derniereManche, dureeJeuManches } from "../manches.js";
import { S } from "../schema.js";
import { JOUEURS_MAX } from "@blink/shared";

export const ID_CIBLES = "exemple-cibles";
/** 5 vagues (les « manches ») de 12 cibles, une seule à l’entraînement. Le téléphone ne reçoit que la vague en cours. */
const CIBLES_PAR_VAGUE = 12;
const VAGUES = 5;
const ECART_MS = 2100;
/** Durée pendant laquelle une cible reste touchable (ms). */
const VISIBLE_MS = 1800;
/** Marge accordée à la latence réseau (ms). */
const GRACE_MS = 300;
/** Première cible, et tirage de l’instant de chacune. */
const DEBUT_MS = 1500;
const ALEA_MS = 400;
/** Garde-fou à déclarer : toutes les vagues, et la marge de `dureeJeuManches`. */
const DUREE_JEU_S = dureeJeuManches(VAGUES, CIBLES_PAR_VAGUE * ECART_MS);

export interface Cible {
  id: number;
  /** Position dans le terrain, de 0 à 1. */
  x: number;
  y: number;
  /** Instant d’apparition, en ms depuis le début du jeu. */
  apparaitMs: number;
}

/** Petit générateur à graine (mulberry32), local : les cibles ne dépendent que de la graine du tour. */
function generateur(graine: number): () => number {
  let e = graine | 0;
  return () => {
    e = (e + 0x6d2b79f5) | 0;
    let t = Math.imul(e ^ (e >>> 15), 1 | e);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Les mêmes cibles pour tout le monde (et pour les bots), dérivées de la graine du tour. */
export function genererCibles(graine: number, vagues = VAGUES): Cible[] {
  const r = generateur(graine ^ 0x5eed);
  return Array.from({ length: CIBLES_PAR_VAGUE * vagues }, (_, id) => ({
    id,
    x: Math.round((0.1 + r() * 0.8) * 1000) / 1000,
    y: Math.round((0.15 + r() * 0.7) * 1000) / 1000,
    apparaitMs: DEBUT_MS + id * ECART_MS + Math.floor(r() * ALEA_MS),
  }));
}

const REGLE = "Touche chaque cible dès qu’elle apparaît : plus tu es rapide, plus elle rapporte.";
const RAPPEL = "Même règle : touche les cibles le plus vite possible.";

interface VueTelephoneCibles {
  etape: string;
  vague: number;
  debutA: number;
  cibles: Cible[];
}

const bot: BotMiniJeu<VueTelephoneCibles, { cible: number }> = {
  question: (vue) => (vue.etape === "jeu" ? `vague-${vue.vague}` : null),
  repondre: ({ vue, niveau, alea, maintenant }) =>
    vue.cibles
      .filter(() => alea.suivant() < 0.6 + 0.3 * niveau)
      .map((c) => ({ apresMs: vue.debutA - maintenant + c.apparaitMs + alea.entier(300, 1400), message: { cible: c.id } })),
};

export const cibles: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    absent: "dernier",
    id: ID_CIBLES,
    nom: { fr: "Cibles (exemple)" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 10,
    manches: VAGUES,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: "En cas d’égalité, celui qui a touché le plus de cibles, puis le premier dans l’ordre d’arrivée." },
    besoins: [],
    contenuRenouvelable: false,
    etiquettes: ["réflexe", "exemple"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    const liste = genererCibles(ctx.graine, ctx.manches);
    const ids = ctx.joueurs.map((j) => j.id);
    const scores = new Map<IdJoueur, number>(ids.map((id) => [id, 0]));
    const touchees = new Map<IdJoueur, Set<number>>(ids.map((id) => [id, new Set()]));
    let debutA = 0;
    let finA = 0;
    let vague = 0;
    let phaseJeu = false;
    let resultat: ResultatMiniJeu | null = null;

    const pseudo = (id: IdJoueur): string => ctx.joueurs.find((j) => j.id === id)?.pseudo ?? id;
    const afficherTele = (): void => {
      ctx.tele.afficher({
        etape: "jeu",
        finA,
        scores: ids.map((id) => ({ joueurId: id, pseudo: pseudo(id), score: scores.get(id) ?? 0 })),
      });
    };
    const afficherTelephone = (id: IdJoueur): void => {
      ctx.telephone(id).afficher({
        etape: "jeu",
        debutA,
        finA,
        visibleMs: VISIBLE_MS,
        vague,
        cibles: liste.slice(vague * CIBLES_PAR_VAGUE, (vague + 1) * CIBLES_PAR_VAGUE),
        touchees: [...(touchees.get(id) ?? [])],
        score: scores.get(id) ?? 0,
      });
    };

    /** Heure où la dernière cible de cette vague s’éteint. */
    const finVagueA = (numero: number): number => debutA + (liste[(numero + 1) * CIBLES_PAR_VAGUE - 1]?.apparaitMs ?? 0) + VISIBLE_MS;

    /** Vague suivante, ou fin du jeu après la dernière. */
    const programmer = (): void => {
      // Un appui parti à temps peut arriver un peu après l’extinction : on l’attend avant de finir.
      const derniere = derniereManche(ctx, vague + 1);
      ctx.horloge.apres(Math.max(0, finVagueA(vague) + (derniere ? GRACE_MS : 0) - ctx.horloge.maintenant()), () => {
        if (!phaseJeu) return;
        if (derniere) {
          ctx.signaler.jeuTermine();
          return;
        }
        vague++;
        for (const id of ids) afficherTelephone(id);
        programmer();
      });
    };

    return {
      demarrerIntro() {
        ctx.tele.afficher({ etape: "intro", regle: ctx.dejaJoue ? RAPPEL : REGLE });
        for (const id of ids) ctx.telephone(id).afficher({ etape: "intro", regle: ctx.dejaJoue ? RAPPEL : REGLE });
      },

      demarrerJeu() {
        phaseJeu = true;
        debutA = ctx.horloge.maintenant();
        finA = Math.min(finVagueA(ctx.manches - 1) + GRACE_MS, ctx.finJeuA() ?? Infinity);
        afficherTele();
        for (const id of ids) afficherTelephone(id);
        programmer();
      },

      recevoir(joueur, message) {
        if (!phaseJeu || !ids.includes(joueur)) return undefined;
        // Le schéma a déjà vérifié la forme ; on se défend quand même (le banc appelle `recevoir` sans passer par lui).
        const cible = (message as { cible?: unknown } | null)?.cible;
        if (typeof cible !== "number") return undefined;
        const c = liste[cible];
        const deja = touchees.get(joueur);
        if (!c || !deja || deja.has(cible)) return undefined;
        const ecoule = ctx.horloge.maintenant() - debutA - c.apparaitMs;
        if (ecoule < 0 || ecoule > VISIBLE_MS + GRACE_MS) return undefined; // pas visible : ignoré
        deja.add(cible);
        const rapidite = Math.max(0, 1 - ecoule / VISIBLE_MS);
        const valeur = !ctx.entrainement && c.id >= liste.length - CIBLES_PAR_VAGUE ? 2 : 1;
        scores.set(joueur, (scores.get(joueur) ?? 0) + valeur * (10 + Math.round(10 * rapidite)));
        afficherTele();
        afficherTelephone(joueur);
        return undefined;
      },

      joueurDeconnecte() {
        // Rien à attendre : le jeu dure un temps fixe et ne dépend de personne.
      },

      joueurReconnecte(joueur) {
        if (phaseJeu) afficherTelephone(joueur);
      },

      terminer(): ResultatMiniJeu {
        phaseJeu = false;
        const classement = ctx.classer(scores, (a, b) => (touchees.get(b)?.size ?? 0) - (touchees.get(a)?.size ?? 0));
        resultat = { classement, stats: Object.fromEntries(ids.map((id) => [id, { score: scores.get(id) ?? 0, touchees: touchees.get(id)?.size ?? 0 }])) };
        return resultat;
      },

      demarrerResultats() {
        const classement = resultat?.classement ?? ids;
        ctx.tele.afficher({ etape: "resultats", classement: classement.map((id) => ({ joueurId: id, pseudo: pseudo(id), score: scores.get(id) ?? 0 })) });
        classement.forEach((id, i) => ctx.telephone(id).afficher({ etape: "resultats", rang: i + 1, score: scores.get(id) ?? 0 }));
      },

      detruire() {
        phaseJeu = false;
      },
    };
  },

  messages: S.objet({ cible: S.entier(0, CIBLES_PAR_VAGUE * VAGUES - 1) }),

  vues: {
    tele: S.ou(
      S.objet({ etape: S.enum("intro"), regle: S.chaine(200) }),
      S.objet({ etape: S.enum("jeu"), finA: S.nombre(0, 1e15), scores: S.tableau(S.objet({ joueurId: S.chaine(20), pseudo: S.chaine(40), score: S.entier(0, 100000) }), JOUEURS_MAX) }),
      S.objet({ etape: S.enum("resultats"), classement: S.tableau(S.objet({ joueurId: S.chaine(20), pseudo: S.chaine(40), score: S.entier(0, 100000) }), JOUEURS_MAX) }),
    ),
  },

  // Un bot touche 60 à 90 % des cibles selon son niveau, entre 0,3 s et 1,4 s après leur apparition. Le téléphone reçoit
  // les cibles de la vague d’avance avec leur heure (le jeu se joue sur le réflexe) : le bot les lit au même endroit.
  bot,
};
