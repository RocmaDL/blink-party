// Mini-jeu « Blind test » (fiche Q5, catalogue-mini-jeux/02-familles/04-quiz-et-culture.md).
// Règle : la télé joue un extrait, chacun tape le titre sur son téléphone. Le titre rapporte tous les points (plus il
// arrive tôt, plus il vaut), l’artiste ou un invité (feat.) la moitié. Essais illimités pendant l’écoute ; après
// l’artiste, on peut encore trouver le titre (les points sont remplacés, pas additionnés). Jugement :
// blind-test-reponse.ts (accents, casse, fautes de frappe tolérés).
// Trois temps, sur 5 minutes au moins (./manches.ts) : une première série, une seconde série tirée d’un autre catalogue
// (15 s d’écoute au lieu de 20, points doubles), puis un dernier extrait aux points triples. Le classement provisoire
// s’affiche entre deux temps. Aux trois cinquièmes de l’écoute, la télé montre des lettres du titre à tout le monde.
// L’écoute s’arrête dès que tous les présents ont le titre ; la musique, elle, continue pendant la révélation (5 s).
// Contenu : CATALOGUES_BLIND_TEST (top France, top monde, tubes de tous les temps…), générés hors partie par
// scripts/blind-test-catalogue.mjs (aucune connexion ici). Deux catalogues sont tirés au sort à chaque partie, et aucun
// titre ne revient.
// Les types des vues et des messages sont dans @blink/shared (mini-jeux/blind-test.ts).
import {
  BLIND_TEST_TEXTE_MAX,
  ID_BLIND_TEST,
  type IssueMiniJeu,
  type MessageBlindTest,
  type SerieBlindTest,
  type TourBlindTest,
  type TrouveBlindTest,
  type VueTeleBlindTest,
  type VueTelephoneBlindTest,
} from "@blink/shared";
import { CATALOGUES_BLIND_TEST, type CatalogueBlindTest, type MorceauBlindTest } from "./blind-test-catalogues/index.js";
import { juger, type Verdict } from "./blind-test-reponse.js";
import type { AleaMiniJeu, BotMiniJeu, ContexteMiniJeu, IdJoueur, InstanceMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { issueDuClassement } from "./classement.js";
import { avancement, dureeJeuPour, estDerniereManche } from "./manches.js";
import { S } from "./schema.js";

const REVELATION_MS = 5_000;
const CLASSEMENT_MS = 6_000;
/** Les trois temps de la partie : l’écoute raccourcit, les points montent. La finale n’a qu’un extrait. */
const SERIES: Record<SerieBlindTest, { ecouteMs: number; fois: number }> = {
  premiere: { ecouteMs: 20_000, fois: 1 },
  double: { ecouteMs: 15_000, fois: 2 },
  finale: { ecouteMs: 20_000, fois: 3 },
};
/** L’indice (lettres cachées) arrive à cette part de l’écoute : qui sèche garde une chance, pour moins de points. */
const PART_INDICE = 0.6;
/** Part des 5 minutes jouée avec la première série. */
const PART_PREMIERE = 0.5;

const DUREES = {
  mancheMaxMs: CLASSEMENT_MS + SERIES.double.ecouteMs + REVELATION_MS,
  finaleMinMs: CLASSEMENT_MS + REVELATION_MS,
  finaleMaxMs: CLASSEMENT_MS + SERIES.finale.ecouteMs + REVELATION_MS,
};
const DUREE_JEU_S = dureeJeuPour(DUREES);
/** Points du titre : de POINTS_MIN (à la dernière seconde) à POINTS_MIN + POINTS_VITESSE (immédiat). L’artiste : la moitié. */
const POINTS_MIN = 500;
const POINTS_VITESSE = 500;
/** Essais par joueur et par manche (au-delà, on ignore : pas de réponses en rafale). */
const ESSAIS_MAX = 25;
/**
 * Titres d’un catalogue jouable. Au plus vite (tout le monde trouve aussitôt), une moitié de partie enchaîne un extrait
 * toutes les 5 s, soit 31 : il en faut un peu plus, car un titre déjà entendu dans l’autre catalogue est sauté.
 */
const TITRES_MIN = 40;

const REGLE = "Tape le titre de la chanson qui passe à la télé, le plus vite possible (l’artiste rapporte la moitié).";
const RAPPEL = "Même règle\u00A0: le titre, et vite (l’artiste rapporte la moitié).";
/** Une seule ligne à la télé, sous le classement : 80 caractères environ. */
const DEPARTAGE = "À égalité\u00A0: le plus de titres, puis d’artistes, puis le plus rapide, puis le sort.";
const PERSONNE = "Personne n’a rien trouvé\u00A0: rangs tirés au sort.";

interface Reponse {
  trouve: TrouveBlindTest;
  points: number;
  /** Délai en ms entre le début de l’écoute et la meilleure trouvaille. */
  delai: number;
  essais: number;
  dernier: { texte: string; verdict: Verdict } | null;
}

interface Tour {
  morceau: MorceauBlindTest;
  mode: SerieBlindTest;
  reponses: Map<IdJoueur, Reponse>;
}

/** Mélange de Fisher-Yates sur une copie, avec le hasard de la graine. */
function melanger<T>(liste: readonly T[], alea: AleaMiniJeu): T[] {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = alea.entier(0, i);
    [copie[i], copie[j]] = [copie[j] as T, copie[i] as T];
  }
  return copie;
}

/** Le même titre, quels que soient la casse, les accents et la ponctuation : deux catalogues partagent quelques chansons. */
const cleTitre = (m: MorceauBlindTest): string => m.titre.normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

/** Deux catalogues différents, chacun mélangé, sans titre commun : de quoi jouer toute la partie sans doublon. */
export function tirerSeries(catalogues: readonly CatalogueBlindTest[], alea: AleaMiniJeu): { nom: string; morceaux: MorceauBlindTest[] }[] {
  const vus = new Set<string>();
  return melanger(catalogues, alea)
    .slice(0, 2)
    .map((c) => ({ nom: c.nom, morceaux: melanger(c.morceaux, alea) }))
    .map((c, i, tous) => {
      // La seconde série perd les titres de la première : le petit catalogue en garde toujours assez (voir TITRES_MIN).
      if (i === 1) for (const m of (tous[0] as { morceaux: MorceauBlindTest[] }).morceaux) vus.add(cleTitre(m));
      return { nom: c.nom, morceaux: c.morceaux.filter((m) => !vus.has(cleTitre(m))) };
    });
}

/** Catalogues jouables (assez de titres distincts), tirés au sort à chaque partie. */
export function cataloguesJouables(catalogues: readonly CatalogueBlindTest[] = CATALOGUES_BLIND_TEST): CatalogueBlindTest[] {
  return catalogues.filter((c) => new Set(c.morceaux.map((m) => m.titre)).size >= TITRES_MIN);
}

/** Points du titre trouvé après `delai` ms d’écoute, selon la série. */
export function pointsTitre(delai: number, mode: SerieBlindTest = "premiere"): number {
  const { ecouteMs, fois } = SERIES[mode];
  return fois * (POINTS_MIN + Math.round((POINTS_VITESSE * Math.max(0, ecouteMs - delai)) / ecouteMs));
}

/** Points de l’artiste trouvé après `delai` ms : la moitié de ceux du titre au même moment. */
export function pointsArtiste(delai: number, mode: SerieBlindTest = "premiere"): number {
  return Math.round(pointsTitre(delai, mode) / 2);
}

/**
 * Un texte en lettres cachées : la première de chaque mot, puis des points (« Alors on danse » → « A•••• o• d•••• »).
 * La télé le montre si l’extrait ne se lance pas : la manche reste jouable, et le titre n’est jamais écrit en entier.
 */
export function masquer(texte: string): string {
  const masque = texte.replace(/[\p{L}\p{N}]+/gu, (mot) => [...mot].map((c, i) => (i === 0 ? c : "•")).join(""));
  return masque === texte ? "•".repeat([...texte].length) : masque; // un titre d’une seule lettre
}

/** Tous les titres connus : un bot qui se trompe en tape un autre, comme un joueur qui confond deux chansons. */
const TOUS_LES_TITRES = [...new Set(CATALOGUES_BLIND_TEST.flatMap((c) => c.morceaux.map((m) => m.titre)))];

interface ReponseBlindTest {
  titre: string;
  artiste: string;
}

/**
 * Un bot trouve le titre 25 à 65 fois sur 100 selon son niveau, sinon l’artiste une fois sur trois, sinon rien. Une fois
 * sur trois il tape d’abord un mauvais titre. Il répond entre 4 et 17 s, plus tôt s’il est bon ou si l’écoute est plus
 * courte. À travers le réseau
 * (simulateur), il n’a pas la bonne réponse : il ne tape que des titres au hasard.
 */
const bot: BotMiniJeu<VueTelephoneBlindTest, MessageBlindTest, ReponseBlindTest> = {
  question: (vue) => (vue.etape === "saisie" && vue.trouve !== "titre" ? `extrait-${vue.manche}` : null),
  repondre({ vue, reponse, niveau, alea, maintenant }) {
    if (vue.etape !== "saisie") return [];
    const taper = (apresMs: number, texte: string) => ({ apresMs, message: { manche: vue.manche, texte } });
    const quand = alea.entier(4_000, Math.max(5_000, Math.min(17_000, vue.finA - maintenant - 2_000) - Math.round(5_000 * niveau)));
    const etapes = alea.suivant() < 1 / 3 ? [taper(Math.round(quand * 0.6), alea.choisir(TOUS_LES_TITRES))] : [];
    const trouveTitre = alea.suivant() < 0.25 + 0.4 * niveau;
    const trouveArtiste = alea.suivant() < 1 / 3;
    if (!reponse) return etapes;
    if (trouveTitre) etapes.push(taper(quand, reponse.titre));
    else if (trouveArtiste) etapes.push(taper(quand, reponse.artiste));
    return etapes;
  },
};

export const blindTest: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    absent: "dernier",
    id: ID_BLIND_TEST,
    nom: { fr: "Blind test", en: "Blind Test" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 8,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: DEPARTAGE },
    besoins: ["audioTele", "saisieTexte"],
    contenuRenouvelable: true,
    sourceContenu: "apple-music:classements+wikipedia:meilleures-ventes",
    etiquettes: ["musique", "quiz"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    const ids = ctx.joueurs.map((j) => j.id);
    const series = tirerSeries(cataloguesJouables(), ctx.alea);
    const catalogues = series.map((c) => c.nom);
    /** Extraits entamés, dans l’ordre. Une fin forcée par le moteur peut couper le dernier. */
    const tours: Tour[] = [];
    let etape: "attente" | "ecoute" | "revelation" | "classement" | "fini" = "attente";
    /** Série de l’extrait suivant, fixée au moment où il se décide. */
    let aVenir: SerieBlindTest = "premiere";
    let debutJeuA = 0;
    let debutManche = 0;
    let finRevelation = 0;
    let minuteur: { annuler(): void } | null = null;
    let minuteurIndice: { annuler(): void } | null = null;
    let resultat: ResultatMiniJeu | null = null;
    let issue: IssueMiniJeu = { gagnant: false, departage: PERSONNE };

    const courant = (): Tour | undefined => tours.at(-1);
    const scoreDe = (id: IdJoueur): number => tours.reduce((s, t) => s + (t.reponses.get(id)?.points ?? 0), 0);
    const compte = (id: IdJoueur, quoi: "titre" | "artiste"): number => tours.filter((t) => t.reponses.get(id)?.trouve === quoi).length;
    const delaiDe = (id: IdJoueur): number => tours.reduce((s, t) => s + (t.reponses.get(id)?.trouve ? (t.reponses.get(id)?.delai ?? 0) : 0), 0);
    const classer = (): IdJoueur[] => {
      // Un joueur qui n’a jamais rien trouvé est absent de `scores` : classé derrière.
      const scores = new Map<IdJoueur, number>();
      for (const id of ids) if (tours.some((t) => t.reponses.get(id)?.trouve)) scores.set(id, scoreDe(id));
      issue = issueDuClassement(scores, ids.length, { regle: DEPARTAGE, personne: PERSONNE });
      return ctx.classer(scores, (a, b) => {
        const titres = compte(b, "titre") - compte(a, "titre");
        if (titres !== 0) return titres;
        const artistes = compte(b, "artiste") - compte(a, "artiste");
        if (artistes !== 0) return artistes;
        return delaiDe(a) - delaiDe(b); // 0 : tirage au sort
      });
    };

    /** La série de l’extrait qui commencerait dans `dansMs`. */
    const serieDans = (dansMs: number): SerieBlindTest => {
      const alors = { ...ctx, horloge: { ...ctx.horloge, maintenant: () => ctx.horloge.maintenant() + dansMs } };
      if (estDerniereManche(alors, DUREES)) return "finale";
      return avancement(alors, debutJeuA) < PART_PREMIERE ? "premiere" : "double";
    };
    /** La première série joue le premier catalogue, la suite le second ; l’autre prend le relais s’il est épuisé. */
    const piocheDe = (mode: SerieBlindTest): MorceauBlindTest[] => {
      const [premiere = [], seconde = []] = series.map((c) => c.morceaux);
      const [voulue, autre] = mode === "premiere" ? [premiere, seconde] : [seconde, premiere];
      return voulue.length > 0 ? voulue : autre;
    };
    const nomSerie = (mode: SerieBlindTest): string => (mode === "premiere" ? catalogues[0] : catalogues[1]) ?? "Blind test";
    /** À précharger : l’extrait suivant, s’il commence à l’heure prévue. */
    const prochainExtrait = (dansMs: number): string | null => (courant()?.mode === "finale" ? null : (piocheDe(serieDans(dansMs))[0]?.extrait ?? null));
    const enTete = (t: Tour): TourBlindTest => ({ manche: tours.length, mode: t.mode, fois: SERIES[t.mode].fois });

    // ---------- Vues ----------

    const afficherTele = (): void => {
      const t = courant();
      if (!t) return;
      const m = t.morceau;
      const { ecouteMs } = SERIES[t.mode];
      if (etape === "ecoute") {
        const finA = debutManche + ecouteMs;
        const vue: VueTeleBlindTest = {
          etape: "ecoute",
          ...enTete(t),
          extrait: { url: m.extrait, debutA: debutManche },
          ecouteMs,
          finA,
          indiceA: debutManche + ecouteMs * PART_INDICE,
          joueurs: ids.map((id) => ({ joueurId: id, trouve: t.reponses.get(id)?.trouve ?? null })),
          indice: { titre: masquer(m.titre), artiste: masquer(m.artiste) },
          prochainExtrait: prochainExtrait(finA + REVELATION_MS - ctx.horloge.maintenant()),
        };
        ctx.tele.afficher(vue);
      } else if (etape === "revelation") {
        const vue: VueTeleBlindTest = {
          etape: "revelation",
          ...enTete(t),
          morceau: { titre: m.titre, artiste: m.artiste, pochette: m.pochette },
          finA: finRevelation,
          pointsManche: ids
            .map((id) => ({ joueurId: id, points: t.reponses.get(id)?.points ?? 0, trouve: t.reponses.get(id)?.trouve ?? null }))
            .sort((a, b) => b.points - a.points),
          prochainExtrait: prochainExtrait(finRevelation - ctx.horloge.maintenant()),
        };
        ctx.tele.afficher(vue);
      } else if (etape === "classement") {
        const vue: VueTeleBlindTest = {
          etape: "classement",
          mode: aVenir,
          fois: SERIES[aVenir].fois,
          catalogue: nomSerie(aVenir),
          classement: classer().map((id) => ({ joueurId: id, score: scoreDe(id) })),
          prochainExtrait: piocheDe(aVenir)[0]?.extrait ?? null,
        };
        ctx.tele.afficher(vue);
      }
    };

    const afficherTelephone = (id: IdJoueur): void => {
      const t = courant();
      if (!t) return;
      const rep = t.reponses.get(id);
      const { ecouteMs } = SERIES[t.mode];
      if (etape === "ecoute") {
        const vue: VueTelephoneBlindTest = {
          etape: "saisie",
          ...enTete(t),
          ecouteMs,
          finA: debutManche + ecouteMs,
          trouve: rep?.trouve ?? null,
          points: rep?.points ?? 0,
          dernier: rep?.dernier ?? null,
          essais: rep?.essais ?? 0,
          indice: ctx.horloge.maintenant() >= debutManche + ecouteMs * PART_INDICE ? { titre: masquer(t.morceau.titre), artiste: masquer(t.morceau.artiste) } : null,
        };
        ctx.telephone(id).afficher(vue);
      } else if (etape === "revelation") {
        const vue: VueTelephoneBlindTest = {
          etape: "revelation",
          ...enTete(t),
          titre: t.morceau.titre,
          artiste: t.morceau.artiste,
          trouve: rep?.trouve ?? null,
          points: rep?.points ?? 0,
          score: scoreDe(id),
        };
        ctx.telephone(id).afficher(vue);
      } else if (etape === "classement") {
        const vue: VueTelephoneBlindTest = { etape: "classement", mode: aVenir, fois: SERIES[aVenir].fois, catalogue: nomSerie(aVenir), rang: classer().indexOf(id) + 1, score: scoreDe(id) };
        ctx.telephone(id).afficher(vue);
      }
    };

    const afficherTout = (): void => {
      afficherTele();
      for (const id of ids) afficherTelephone(id);
    };

    // ---------- Déroulement ----------
    // Écoute → révélation (à l’heure, ou dès que tous les présents ont le titre) → extrait suivant, avec le classement
    // provisoire quand la série change. On enchaîne jusqu’aux 5 minutes (./manches.ts), puis vient l’extrait final.

    const suite = (): void => {
      const avant = courant()?.mode;
      aVenir = serieDans(0);
      if (avant === "finale" || ctx.presents().size === 0 || piocheDe(aVenir).length === 0) {
        etape = "fini";
        ctx.signaler.jeuTermine();
        return;
      }
      if (avant === undefined || avant === aVenir) return ecouter();
      etape = "classement";
      afficherTout();
      minuteur = ctx.horloge.apres(CLASSEMENT_MS, ecouter);
    };

    const ecouter = (): void => {
      const morceau = piocheDe(aVenir).shift();
      if (!morceau) return;
      tours.push({ morceau, mode: aVenir, reponses: new Map() });
      etape = "ecoute";
      debutManche = ctx.horloge.maintenant();
      afficherTout();
      const { ecouteMs } = SERIES[aVenir];
      minuteur = ctx.horloge.apres(ecouteMs, reveler);
      // Pas avant l’heure : un téléphone ne doit pas en savoir plus que la télé.
      minuteurIndice = ctx.horloge.apres(Math.ceil(ecouteMs * PART_INDICE), () => ids.forEach(afficherTelephone));
    };

    const reveler = (): void => {
      if (etape !== "ecoute") return;
      minuteur?.annuler();
      minuteurIndice?.annuler();
      etape = "revelation";
      finRevelation = ctx.horloge.maintenant() + REVELATION_MS;
      afficherTout();
      minuteur = ctx.horloge.apres(REVELATION_MS, suite);
    };

    const toutLeMondeATrouve = (): boolean => {
      const presents = [...ctx.presents()];
      return presents.length > 0 && presents.every((id) => courant()?.reponses.get(id)?.trouve === "titre");
    };

    /** Le titre trouvé le plus vite de la partie. */
    const plusRapide = (): string[] => {
      const trouves = tours.flatMap((t) => [...t.reponses].filter(([, r]) => r.trouve === "titre").map(([id, r]) => ({ id, delai: r.delai, titre: t.morceau.titre })));
      const mieux = trouves.sort((a, b) => a.delai - b.delai)[0];
      if (!mieux) return [];
      const pseudo = ctx.joueurs.find((j) => j.id === mieux.id)?.pseudo ?? mieux.id;
      return [`${pseudo} a trouvé «\u00A0${mieux.titre}\u00A0» en ${Math.max(1, Math.round(mieux.delai / 1000))}\u00A0s.`];
    };

    return {
      demarrerIntro() {
        const regle = ctx.dejaJoue ? RAPPEL : REGLE;
        const vueTele: VueTeleBlindTest = {
          etape: "intro",
          regle,
          rappel: ctx.dejaJoue,
          catalogues,
          prochainExtrait: piocheDe("premiere")[0]?.extrait ?? null,
        };
        ctx.tele.afficher(vueTele);
        for (const id of ids) {
          const vue: VueTelephoneBlindTest = { etape: "intro", regle, catalogues };
          ctx.telephone(id).afficher(vue);
        }
      },

      demarrerJeu() {
        debutJeuA = ctx.horloge.maintenant();
        suite();
      },

      recevoir(joueur, message) {
        if (etape !== "ecoute") return "Attends le prochain extrait.";
        if (!ids.includes(joueur)) return undefined;
        const m = message as { manche?: unknown; texte?: unknown } | null;
        const manche = m?.manche;
        const texte = m?.texte;
        if (typeof manche !== "number" || typeof texte !== "string") return "Tape un titre ou un artiste.";
        if (manche !== tours.length) return "Trop tard\u00A0: cet extrait est fini.";
        const propre = texte.trim().slice(0, BLIND_TEST_TEXTE_MAX);
        if (!propre) return "Tape un titre ou un artiste.";
        const tour = courant();
        if (!tour) return undefined;
        const { morceau, mode, reponses } = tour;
        const rep: Reponse = reponses.get(joueur) ?? { trouve: null, points: 0, delai: 0, essais: 0, dernier: null };
        if (rep.trouve === "titre") return "Tu as déjà trouvé le titre.";
        if (rep.essais >= ESSAIS_MAX) return "Plus d’essai pour cet extrait.";
        const delai = Math.max(0, ctx.horloge.maintenant() - debutManche);
        const verdict = juger(propre, morceau);
        rep.essais += 1;
        rep.dernier = { texte: propre, verdict };
        if (verdict === "titre") {
          rep.trouve = "titre";
          rep.points = pointsTitre(delai, mode);
          rep.delai = delai;
        } else if (verdict === "artiste" && rep.trouve === null) {
          rep.trouve = "artiste";
          rep.points = pointsArtiste(delai, mode);
          rep.delai = delai;
        }
        reponses.set(joueur, rep);
        afficherTele();
        afficherTelephone(joueur);
        if (toutLeMondeATrouve()) reveler();
        return undefined;
      },

      joueurDeconnecte() {
        // Le moteur a déjà retiré le joueur de ctx.presents() : c’était peut-être le dernier à chercher.
        if (etape === "ecoute" && toutLeMondeATrouve()) reveler();
      },

      joueurReconnecte(joueur) {
        afficherTelephone(joueur);
      },

      bonneReponse(): ReponseBlindTest | undefined {
        const m = courant()?.morceau;
        return etape === "ecoute" && m ? { titre: m.titre, artiste: m.artiste } : undefined;
      },

      terminer(): ResultatMiniJeu {
        etape = "fini";
        minuteur?.annuler();
        minuteurIndice?.annuler();
        const ordre = classer();
        resultat = {
          classement: ordre,
          stats: Object.fromEntries(ordre.map((id) => [id, { score: scoreDe(id), titres: compte(id, "titre"), artistes: compte(id, "artiste") }])),
          faitsMarquants: plusRapide(),
        };
        return resultat;
      },

      demarrerResultats() {
        const classement = resultat?.classement ?? ids;
        const vueTele: VueTeleBlindTest = {
          etape: "resultats",
          classement: classement.map((id) => ({ joueurId: id, score: scoreDe(id), titres: compte(id, "titre"), artistes: compte(id, "artiste") })),
          manches: tours.length,
          issue,
          faitsMarquants: resultat?.faitsMarquants ?? [],
        };
        ctx.tele.afficher(vueTele);
        classement.forEach((id, i) => {
          const vue: VueTelephoneBlindTest = {
            etape: "resultats",
            rang: i + 1,
            score: scoreDe(id),
            titres: compte(id, "titre"),
            artistes: compte(id, "artiste"),
            manches: tours.length,
            issue,
          };
          ctx.telephone(id).afficher(vue);
        });
      },

      detruire() {
        etape = "fini";
        minuteur?.annuler();
        minuteurIndice?.annuler();
        tours.length = 0;
      },
    };
  },

  messages: S.objet({ manche: S.entier(1, 200), texte: S.chaine(BLIND_TEST_TEXTE_MAX * 2, 1) }),

  bot,
};
