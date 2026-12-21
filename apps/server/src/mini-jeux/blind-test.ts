// Mini-jeu « Blind test » (fiche Q5, catalogue-mini-jeux/02-familles/04-quiz-et-culture.md).
// Règle : la télé joue un extrait, chacun tape le titre sur son téléphone. Le titre rapporte tous les points (plus il
// arrive tôt, plus il vaut), l’artiste ou un invité (feat.) la moitié. Essais illimités pendant l’écoute ; après
// l’artiste, on peut encore trouver le titre (les points sont remplacés, pas additionnés). Jugement :
// blind-test-reponse.ts (accents, casse, fautes de frappe tolérés).
// 6 manches de 20 s d’écoute et 5 s de révélation, calées sur l’horloge du serveur (jamais avancées : la musique
// continue même quand tout le monde a trouvé, et les bots gardent leur calendrier).
// Contenu : CATALOGUES_BLIND_TEST (top France, top monde, tubes de tous les temps…), générés hors partie par
// scripts/blind-test-catalogue.mjs (aucune connexion ici). Un catalogue est tiré au sort à chaque partie.
// Les types des vues et des messages sont dans @blink/shared (mini-jeux/blind-test.ts).
import {
  BLIND_TEST_TEXTE_MAX,
  ID_BLIND_TEST,
  type TrouveBlindTest,
  type VueTeleBlindTest,
  type VueTelephoneBlindTest,
} from "@blink/shared";
import { CATALOGUES_BLIND_TEST, type CatalogueBlindTest, type MorceauBlindTest } from "./blind-test-catalogues/index.js";
import { juger, type Verdict } from "./blind-test-reponse.js";
import type { AleaMiniJeu, ContexteMiniJeu, IdJoueur, InstanceMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { S } from "./schema.js";

const MANCHES = 6;
const ECOUTE_MS = 20_000;
const REVELATION_MS = 5_000;
const DUREE_MANCHE_MS = ECOUTE_MS + REVELATION_MS;
const DUREE_JEU_S = (MANCHES * DUREE_MANCHE_MS) / 1000;
/** Points du titre : de POINTS_MIN (à la dernière seconde) à POINTS_MIN + POINTS_VITESSE (immédiat). L’artiste : la moitié. */
const POINTS_MIN = 500;
const POINTS_VITESSE = 500;
/** Essais par joueur et par manche (au-delà, on ignore : pas de réponses en rafale). */
const ESSAIS_MAX = 25;
/** Il faut au moins une manche par titre distinct. */
const TITRES_MIN = MANCHES;

const REGLE = "La télé joue un extrait\u00A0: tape le titre. L’artiste ne rapporte que la moitié des points.";
const RAPPEL = "Même règle\u00A0: le titre, et vite. L’artiste vaut la moitié.";

interface Reponse {
  trouve: TrouveBlindTest;
  points: number;
  /** Délai en ms entre le début de l’écoute et la meilleure trouvaille. */
  delai: number;
  essais: number;
  dernier: { texte: string; verdict: Verdict } | null;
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

/** Tire les morceaux des manches : distincts, dans un ordre dérivé de la graine. */
export function tirerManches(catalogue: readonly MorceauBlindTest[], nombre: number, alea: AleaMiniJeu): MorceauBlindTest[] {
  return melanger(catalogue, alea).slice(0, Math.min(nombre, catalogue.length));
}

/** Catalogues jouables (assez de titres distincts), tirés au sort à chaque partie. */
export function cataloguesJouables(catalogues: readonly CatalogueBlindTest[] = CATALOGUES_BLIND_TEST): CatalogueBlindTest[] {
  return catalogues.filter((c) => new Set(c.morceaux.map((m) => m.titre)).size >= TITRES_MIN);
}

/** Points du titre trouvé après `delai` ms d’écoute. */
export function pointsTitre(delai: number): number {
  return POINTS_MIN + Math.round((POINTS_VITESSE * Math.max(0, ECOUTE_MS - delai)) / ECOUTE_MS);
}

/** Points de l’artiste trouvé après `delai` ms : la moitié de ceux du titre au même moment. */
export function pointsArtiste(delai: number): number {
  return Math.round(pointsTitre(delai) / 2);
}

/** Tous les titres connus : un bot tape l’un d’eux, comme un joueur qui tente sa chance. */
const TOUS_LES_TITRES = [...new Set(CATALOGUES_BLIND_TEST.flatMap((c) => c.morceaux.map((m) => m.titre)))];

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
    dureeMaxSecondes: 15 + DUREE_JEU_S + 15,
    retourAutorise: true,
    regleDepartage: { fr: "En cas d’égalité, le plus de titres trouvés, puis d’artistes, puis le temps cumulé le plus court." },
    besoins: ["audioTele", "saisieTexte"],
    contenuRenouvelable: true,
    sourceContenu: "apple-music:classements+wikipedia:meilleures-ventes",
    etiquettes: ["musique", "quiz"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    const ids = ctx.joueurs.map((j) => j.id);
    const jouables = cataloguesJouables();
    const catalogue = jouables.length ? ctx.alea.choisir(jouables) : { id: "vide", nom: "Blind test", morceaux: [] };
    const manches = tirerManches(catalogue.morceaux, MANCHES, ctx.alea);
    const reponses: Map<IdJoueur, Reponse>[] = manches.map(() => new Map());
    let total = manches.length;
    let courante = -1;
    let etape: "attente" | "ecoute" | "revelation" | "fini" = "attente";
    let debutManche = 0;
    let resultat: ResultatMiniJeu | null = null;
    /** Manches réellement entamées (une fin forcée par le moteur peut en couper). */
    let jouees = 0;

    const scoreDe = (id: IdJoueur): number => reponses.reduce((s, r) => s + (r.get(id)?.points ?? 0), 0);
    const compte = (id: IdJoueur, quoi: "titre" | "artiste"): number => reponses.filter((r) => r.get(id)?.trouve === quoi).length;
    const delaiDe = (id: IdJoueur): number => reponses.reduce((s, r) => s + (r.get(id)?.trouve ? (r.get(id)?.delai ?? 0) : 0), 0);
    const prochainExtrait = (): string | null => manches[courante + 1]?.extrait ?? null;

    const afficherTele = (): void => {
      const m = manches[courante];
      if (!m) return;
      const r = reponses[courante];
      if (etape === "ecoute") {
        const vue: VueTeleBlindTest = {
          etape: "ecoute",
          manche: courante + 1,
          manches: total,
          extrait: { url: m.extrait, debutA: debutManche },
          finA: debutManche + ECOUTE_MS,
          joueurs: ids.map((id) => ({ joueurId: id, trouve: r?.get(id)?.trouve ?? null })),
          prochainExtrait: prochainExtrait(),
        };
        ctx.tele.afficher(vue);
      } else if (etape === "revelation") {
        const vue: VueTeleBlindTest = {
          etape: "revelation",
          manche: courante + 1,
          manches: total,
          morceau: { titre: m.titre, artiste: m.artiste, pochette: m.pochette },
          finA: debutManche + DUREE_MANCHE_MS,
          pointsManche: ids
            .map((id) => ({ joueurId: id, points: r?.get(id)?.points ?? 0, trouve: r?.get(id)?.trouve ?? null }))
            .sort((a, b) => b.points - a.points),
          prochainExtrait: prochainExtrait(),
        };
        ctx.tele.afficher(vue);
      }
    };

    const afficherTelephone = (id: IdJoueur): void => {
      const m = manches[courante];
      if (!m) return;
      const rep = reponses[courante]?.get(id);
      if (etape === "ecoute") {
        const vue: VueTelephoneBlindTest = {
          etape: "saisie",
          manche: courante + 1,
          manches: total,
          finA: debutManche + ECOUTE_MS,
          trouve: rep?.trouve ?? null,
          points: rep?.points ?? 0,
          dernier: rep?.dernier ?? null,
          essais: rep?.essais ?? 0,
        };
        ctx.telephone(id).afficher(vue);
      } else if (etape === "revelation") {
        const vue: VueTelephoneBlindTest = {
          etape: "revelation",
          manche: courante + 1,
          manches: total,
          titre: m.titre,
          artiste: m.artiste,
          trouve: rep?.trouve ?? null,
          points: rep?.points ?? 0,
          score: scoreDe(id),
        };
        ctx.telephone(id).afficher(vue);
      }
    };

    const afficherTout = (): void => {
      afficherTele();
      for (const id of ids) afficherTelephone(id);
    };

    // Enchaînement à heure fixe : écoute → révélation → manche suivante (ou fin du jeu).
    const lancerManche = (indice: number): void => {
      if (indice >= total) {
        etape = "fini";
        ctx.signaler.jeuTermine();
        return;
      }
      courante = indice;
      etape = "ecoute";
      debutManche = ctx.horloge.maintenant();
      afficherTout();
      ctx.horloge.apres(ECOUTE_MS, () => {
        etape = "revelation";
        afficherTout();
        ctx.horloge.apres(REVELATION_MS, () => lancerManche(indice + 1));
      });
    };

    return {
      demarrerIntro() {
        const regle = ctx.dejaJoue ? RAPPEL : REGLE;
        const vueTele: VueTeleBlindTest = {
          etape: "intro",
          regle,
          rappel: ctx.dejaJoue,
          catalogue: catalogue.nom,
          manches: total,
          prochainExtrait: manches[0]?.extrait ?? null,
        };
        ctx.tele.afficher(vueTele);
        for (const id of ids) {
          const vue: VueTelephoneBlindTest = { etape: "intro", regle, catalogue: catalogue.nom };
          ctx.telephone(id).afficher(vue);
        }
      },

      demarrerJeu() {
        // Le moteur peut raccourcir la phase : on ne joue que les manches qui tiennent avant ctx.finJeuA().
        const maintenant = ctx.horloge.maintenant();
        const finA = ctx.finJeuA() ?? maintenant + DUREE_JEU_S * 1000;
        total = Math.max(1, Math.min(manches.length, Math.floor((finA - maintenant) / DUREE_MANCHE_MS)));
        lancerManche(0);
      },

      recevoir(joueur, message) {
        if (etape !== "ecoute") return "Attends le prochain extrait.";
        if (!ids.includes(joueur)) return undefined;
        const m = message as { manche?: unknown; texte?: unknown } | null;
        const manche = m?.manche;
        const texte = m?.texte;
        if (typeof manche !== "number" || typeof texte !== "string") return "Tape un titre ou un artiste.";
        if (manche !== courante + 1) return undefined; // réponse d’une manche passée : ignorée
        const propre = texte.trim().slice(0, BLIND_TEST_TEXTE_MAX);
        if (!propre) return "Tape un titre ou un artiste.";
        const r = reponses[courante];
        const morceau = manches[courante];
        if (!r || !morceau) return undefined;
        const rep: Reponse = r.get(joueur) ?? { trouve: null, points: 0, delai: 0, essais: 0, dernier: null };
        if (rep.trouve === "titre") return "Tu as déjà trouvé le titre.";
        if (rep.essais >= ESSAIS_MAX) return "Plus d’essai pour cet extrait.";
        const delai = Math.max(0, ctx.horloge.maintenant() - debutManche);
        const verdict = juger(propre, morceau);
        rep.essais += 1;
        rep.dernier = { texte: propre, verdict };
        if (verdict === "titre") {
          rep.trouve = "titre";
          rep.points = pointsTitre(delai);
          rep.delai = delai;
        } else if (verdict === "artiste" && rep.trouve === null) {
          rep.trouve = "artiste";
          rep.points = pointsArtiste(delai);
          rep.delai = delai;
        }
        r.set(joueur, rep);
        afficherTele();
        afficherTelephone(joueur);
        return undefined;
      },

      joueurDeconnecte() {
        // Rien à attendre : les manches avancent à heure fixe.
      },

      joueurReconnecte(joueur) {
        if (etape === "ecoute" || etape === "revelation") afficherTelephone(joueur);
      },

      terminer(): ResultatMiniJeu {
        etape = "fini";
        jouees = Math.max(0, Math.min(total, courante + 1));
        // Un joueur qui n’a jamais rien trouvé est absent de `scores` : classé derrière.
        const scores = new Map<IdJoueur, number>();
        for (const id of ids) if (reponses.some((r) => r.get(id)?.trouve)) scores.set(id, scoreDe(id));
        const ordre = ctx.classer(scores, (a, b) => {
          const titres = compte(b, "titre") - compte(a, "titre");
          if (titres !== 0) return titres;
          const artistes = compte(b, "artiste") - compte(a, "artiste");
          if (artistes !== 0) return artistes;
          const delai = delaiDe(a) - delaiDe(b);
          if (delai !== 0) return delai;
          return ids.indexOf(a) - ids.indexOf(b);
        });
        const joues = manches.slice(0, jouees);
        resultat = {
          classement: ordre,
          stats: Object.fromEntries(ordre.map((id) => [id, { score: scoreDe(id), titres: compte(id, "titre"), artistes: compte(id, "artiste") }])),
          faitsMarquants: joues.length ? [`Titres joués\u00A0: ${joues.map((m) => `${m.titre} (${m.artiste})`).join(", ")}.`] : [],
        };
        return resultat;
      },

      demarrerResultats() {
        const classement = resultat?.classement ?? ids;
        const vueTele: VueTeleBlindTest = {
          etape: "resultats",
          catalogue: catalogue.nom,
          classement: classement.map((id) => ({ joueurId: id, score: scoreDe(id), titres: compte(id, "titre"), artistes: compte(id, "artiste") })),
          manches: jouees,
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
            manches: jouees,
          };
          ctx.telephone(id).afficher(vue);
        });
      },

      detruire() {
        etape = "fini";
        for (const r of reponses) r.clear();
      },
    };
  },

  messages: S.objet({ manche: S.entier(1, MANCHES), texte: S.chaine(BLIND_TEST_TEXTE_MAX * 2, 1) }),

  // Un bot ne connaît pas la réponse : il tape deux titres au hasard parmi tous les catalogues, comme un joueur
  // qui tente sa chance (il tombe juste de temps en temps).
  strategieBot: ({ alea, dureeJeuMs }) => {
    const etapes = [];
    for (let i = 0; i < MANCHES && i * DUREE_MANCHE_MS < dureeJeuMs; i++) {
      for (const [min, max] of [
        [3_000, 9_000],
        [10_000, 18_000],
      ] as const) {
        etapes.push({ apresMs: i * DUREE_MANCHE_MS + alea.entier(min, max), message: { manche: i + 1, texte: alea.choisir(TOUS_LES_TITRES) } });
      }
    }
    return etapes;
  },
};
