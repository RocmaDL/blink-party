// Module serveur du mini-jeu « Balade ministère » (créé par « npm run nouveau-mini-jeu »).
// Contrat v1 : ./contrat.ts et ./README.md. Guide : docs/ajouter-un-mini-jeu.md.
//
// Règle : une balade filmée (vidéo YouTube) passe à la télé ; chacun pose une épingle sur la carte du monde de son
// téléphone. Plus l’épingle est proche de l’endroit filmé, plus elle rapporte (1 000 points au plus), avec un bonus
// de rapidité de 10 % au plus. Chaque balade est suivie d’une révélation sur la carte de la télé.
// Trois temps, sur 5 minutes au moins (./manches.ts) : une première série, une seconde série aux points doubles avec moins
// de temps pour poser, puis une dernière balade aux points triples. Le classement provisoire s’affiche entre deux temps,
// pendant que la vidéo suivante se charge. Aucun lieu ne revient, et deux balades de suite changent de pays.
// Un mini-jeu JOUE ; le moteur décide de ce que ça rapporte. Il ne touche jamais aux pièces, Blinks, objets ni au plateau.
import {
  ID_BALADE_MYSTERE,
  type EstimationBalade,
  type IssueMiniJeu,
  type MessageBaladeMystere,
  type PositionBalade,
  type SerieBalade,
  type TourBalade,
  type VueTeleBaladeMystere,
  type VueTelephoneBaladeMystere,
} from "@blink/shared";
import type { BotMiniJeu, ContexteMiniJeu, IdJoueur, InstanceMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { distanceKm, indicesPour, RAYON_TERRE_KM } from "./balade-mystere-indices.js";
import { LIEUX_BALADE, type LieuVideo } from "./balade-mystere-lieux.js";
import { issueDuClassement } from "./classement.js";
import { avancement, dureeJeuPour, estDerniereManche } from "./manches.js";
import { S } from "./schema.js";

/**
 * Chargement de la vidéo au début de chaque manche : la télé la charge derrière « La balade commence… », le chrono
 * ne part qu’ensuite. Le serveur ne sait pas quand la télé est prête (elle n’envoie rien) : le délai est fixe.
 * 8 s couvrent aussi l’habillage que le lecteur YouTube montre seul au démarrage (icône pause au centre, titre,
 * logo), qui s’efface 6 à 7 s après la création du lecteur (constaté le 21/12/2026).
 */
const CHARGEMENT_MS = 8_000;
/** La première vidéo n’a pas pu se lancer pendant une révélation : on lui laisse un peu plus de temps, et la consigne se lit. */
const PREMIER_CHARGEMENT_MS = 11_000;
/** Temps pour regarder la vidéo et poser son épingle, une fois la vidéo chargée, et valeur des points. */
const SERIES: Record<SerieBalade, { devinetteMs: number; fois: number }> = {
  premiere: { devinetteMs: 32_000, fois: 1 },
  double: { devinetteMs: 24_000, fois: 2 },
  finale: { devinetteMs: 32_000, fois: 3 },
};
/** Part des 5 minutes jouée avec la première série. */
const PART_PREMIERE = 0.5;
/**
 * Durée de la révélation qui suit chaque manche. Avec le chargement de la suivante, les joueurs n’ont rien à faire
 * pendant 15 s : c’est le plafond des normes (docs/mini-jeux/normes.md, critère `rythme`).
 */
const REVELATION_MS = 7_000;
const DUREES = {
  mancheMaxMs: CHARGEMENT_MS + SERIES.double.devinetteMs + REVELATION_MS,
  finaleMinMs: CHARGEMENT_MS + REVELATION_MS,
  finaleMaxMs: CHARGEMENT_MS + SERIES.finale.devinetteMs + REVELATION_MS,
};
const DUREE_JEU_S = dureeJeuPour(DUREES); // 371 s
/** Au plus vite (tous posent dès l’ouverture), une balade toutes les 15 s : le tirage en prévoit assez, et une de plus. */
const TIRAGE = Math.ceil((DUREE_JEU_S * 1000) / DUREES.finaleMinMs) + 1;
/** Points d’une épingle posée pile au bon endroit, avant le bonus de rapidité. */
const POINTS_MAX = 1000;
/** Distance (km) qui divise les points par e : 100 km ≈ 951 points, 1 000 km ≈ 607, 5 000 km ≈ 82. */
const ECHELLE_KM = 2000;
/** Bonus de rapidité : jusqu’à 10 % des points, selon le temps restant à la pose. */
const BONUS_RAPIDITE = 0.1;

const REGLE = "Une balade filmée passe à la télé : pose ton épingle sur la carte, au plus près de l’endroit filmé.";
const RAPPEL = "Pose ton épingle au plus près de l’endroit filmé.";
const DEPARTAGE = "En cas d’égalité, la plus petite distance cumulée, puis un tirage au sort.";
const PERSONNE = "Personne n’a posé d’épingle\u00A0: rangs tirés au sort.";
const PERSONNE_PROCHE = "Aucun point marqué\u00A0: la plus petite distance cumulée départage.";

/** Points d’une épingle : décroissance avec la distance, plus le bonus selon la part de temps restant (0 à 1). */
export function pointsPour(distance: number, partRestante: number): number {
  const base = POINTS_MAX * Math.exp(-distance / ECHELLE_KM);
  const bonus = base * BONUS_RAPIDITE * Math.max(0, Math.min(1, partRestante));
  return Math.round(base + bonus);
}

export { distanceKm };

interface Epingle extends PositionBalade {
  heure: number;
}

interface Manche {
  lieu: LieuVideo;
  serie: SerieBalade;
  /** Première balade d’une nouvelle série : le classement provisoire habille le chargement. */
  annonce: boolean;
  debutVideo: number;
  /** Fin du chargement, donc départ du chrono, et fin de la devinette (ms, horloge du jeu). */
  ouvertA: number;
  finA: number;
  /** Fin de la révélation, une fois la devinette close. */
  finRevelationA: number;
  epingles: Map<IdJoueur, Epingle>;
  /** Estimations calculées à la clôture de la devinette. */
  estimations: EstimationBalade[] | null;
}

function arrondi(x: number, chiffres: number): number {
  const f = 10 ** chiffres;
  return Math.round(x * f) / f;
}

/**
 * Erreurs d’un bot, en km, de la meilleure à la pire : il reconnaît la ville ou son pays, il a la bonne région, le bon
 * continent, ou il se trompe complètement. Un bon bot reconnaît plus souvent.
 */
const ERREURS_KM = [
  { jusqua: 400, part: (niveau: number) => 0.1 + 0.25 * niveau },
  { jusqua: 1500, part: (niveau: number) => 0.4 + 0.3 * niveau },
  { jusqua: 5000, part: () => 0.85 },
  { jusqua: 21_000, part: () => 1 },
] as const;

/**
 * Un bot pose son épingle 5 à 24 s après le départ du chrono (jamais dans les deux dernières secondes). Il vise un lieu connu, plus ou moins loin du bon. Il
 * vise une autre ville de la liste plutôt qu’un point au hasard : une épingle en pleine mer ne ressemblerait à personne.
 * À travers le réseau (simulateur), il n’a pas la bonne réponse et vise n’importe quelle ville.
 */
const bot: BotMiniJeu<VueTelephoneBaladeMystere, MessageBaladeMystere, PositionBalade> = {
  question: (vue) => (vue.etape === "devinette" && vue.envoye === null ? `manche-${vue.manche}` : null),
  repondre({ vue, reponse, niveau, alea, maintenant }) {
    if (vue.etape !== "devinette") return [];
    let vise: PositionBalade = alea.choisir(LIEUX_BALADE);
    if (reponse) {
      const tirage = alea.suivant();
      const rang = ERREURS_KM.findIndex((e) => tirage < e.part(niveau));
      const min = rang > 0 ? ERREURS_KM[rang - 1]!.jusqua : 0;
      const max = ERREURS_KM[rang]!.jusqua;
      const bons = LIEUX_BALADE.filter((l) => {
        const d = distanceKm(l, reponse);
        return d >= min && d < max;
      });
      if (bons.length > 0) vise = alea.choisir(bons);
    }
    // Le doigt n’est pas précis : jusqu’à 2 degrés d’écart, environ 200 km.
    const lat = Math.max(-85, Math.min(85, vise.lat + (alea.suivant() - 0.5) * 4));
    const lon = Math.max(-180, Math.min(180, vise.lon + (alea.suivant() - 0.5) * 4));
    const attente = Math.max(0, vue.ouvertA - maintenant);
    const auPlusTard = Math.max(5_000, Math.min(24_000, vue.finMancheA - vue.ouvertA - 2_000));
    return [{ apresMs: attente + alea.entier(5_000, auPlusTard), message: { manche: vue.manche, lat: arrondi(lat, 4), lon: arrondi(lon, 4) } }];
  },
};

export const baladeMystere: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    absent: "dernier",
    id: ID_BALADE_MYSTERE,
    nom: { fr: "Balade ministère" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 8,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: DEPARTAGE },
    // La télé joue le son de la vidéo si la partie l’autorise ; le jeu reste jouable sans.
    besoins: [],
    contenuRenouvelable: true,
    sourceContenu: "Balades filmées sur YouTube (lecteur intégré), crédit de la chaîne affiché à chaque révélation.",
    etiquettes: ["géographie", "vidéo", "carte"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    const ids = ctx.joueurs.map((j) => j.id);

    // Tirage des lieux : tous distincts, jamais deux fois de suite le même pays, chacun avec une seconde de départ hors
    // générique.
    const restants = [...LIEUX_BALADE];
    const tirage: { lieu: LieuVideo; debutVideo: number }[] = [];
    while (tirage.length < TIRAGE && restants.length > 0) {
      const ailleurs = restants.filter((l) => l.pays !== tirage.at(-1)?.lieu.pays);
      const lieu = ctx.alea.choisir(ailleurs.length > 0 ? ailleurs : restants);
      restants.splice(restants.indexOf(lieu), 1);
      const debutVideo = ctx.alea.entier(Math.floor(lieu.dureeS * 0.15), Math.floor(lieu.dureeS * 0.7));
      tirage.push({ lieu, debutVideo });
    }

    const manches: Manche[] = [];
    const totaux = new Map<IdJoueur, number>(ids.map((id) => [id, 0]));
    const distances = new Map<IdJoueur, number>(ids.map((id) => [id, 0]));
    let mode: "attente" | "devinette" | "revelation" | "fini" = "attente";
    let debutJeuA = 0;
    let minuteur: { annuler(): void } | null = null;
    let resultat: ResultatMiniJeu | null = null;
    let issue: IssueMiniJeu = { gagnant: false, departage: PERSONNE };

    const mancheCourante = (): Manche | undefined => manches[manches.length - 1];
    const enTete = (m: Manche): TourBalade => ({ manche: manches.length - 1, serie: m.serie, fois: SERIES[m.serie].fois });

    const poser = (ms: number, rappel: () => void): void => {
      minuteur?.annuler();
      minuteur = ctx.horloge.apres(ms, rappel);
    };

    const classementTotaux = (): IdJoueur[] =>
      ctx.classer(totaux, (a, b) => (distances.get(a) ?? 0) - (distances.get(b) ?? 0));

    const afficherDevinette = (): void => {
      const m = mancheCourante();
      if (!m) return;
      const provisoire = m.annonce ? classementTotaux() : null;
      const vueTele: VueTeleBaladeMystere = {
        etape: "jeu",
        mode: "devinette",
        ...enTete(m),
        video: { id: m.lieu.video, debut: m.debutVideo },
        ouvertA: m.ouvertA,
        son: ctx.reglages.sonTele,
        finMancheA: m.finA,
        repondus: ids.filter((id) => m.epingles.has(id)),
        attendus: ids.filter((id) => !m.epingles.has(id)),
        indices: indicesPour(m.lieu),
        classement: provisoire?.map((id) => ({ joueurId: id, total: totaux.get(id) ?? 0 })) ?? null,
      };
      ctx.tele.afficher(vueTele);
      for (const id of ids) {
        const e = m.epingles.get(id);
        const vue: VueTelephoneBaladeMystere = {
          etape: "devinette",
          ...enTete(m),
          ouvertA: m.ouvertA,
          finMancheA: m.finA,
          envoye: e ? { lat: e.lat, lon: e.lon } : null,
          rang: provisoire ? provisoire.indexOf(id) + 1 : null,
        };
        ctx.telephone(id).afficher(vue);
      }
    };

    const lieuVisible = (l: LieuVideo) => ({ ville: l.ville, pays: l.pays, lat: l.lat, lon: l.lon, chaine: l.chaine });

    const afficherRevelation = (): void => {
      const m = mancheCourante();
      if (!m?.estimations) return;
      const lieu = lieuVisible(m.lieu);
      const suivant = m.serie === "finale" ? undefined : tirage[manches.length];
      const vueTele: VueTeleBaladeMystere = {
        etape: "jeu",
        mode: "revelation",
        prochaine: suivant ? { id: suivant.lieu.video, debut: suivant.debutVideo, son: ctx.reglages.sonTele } : null,
        ...enTete(m),
        lieu,
        estimations: m.estimations,
        sansEpingle: ids.filter((id) => !m.epingles.has(id)),
        totaux: classementTotaux().map((id) => ({ joueurId: id, total: totaux.get(id) ?? 0 })),
        finRevelationA: m.finRevelationA,
      };
      ctx.tele.afficher(vueTele);
      for (const id of ids) {
        const vue: VueTelephoneBaladeMystere = {
          etape: "revelation",
          ...enTete(m),
          lieu,
          mien: m.estimations.find((e) => e.joueurId === id) ?? null,
          total: totaux.get(id) ?? 0,
        };
        ctx.telephone(id).afficher(vue);
      }
    };

    /** Clôt la devinette en cours : calcule distances et points (une seule fois par manche). */
    const compter = (m: Manche): void => {
      if (m.estimations) return;
      const duree = Math.max(1, m.finA - m.ouvertA);
      const estimations: EstimationBalade[] = [];
      for (const id of ids) {
        const e = m.epingles.get(id);
        // Sans épingle : aucun point, et la distance maximale possible pour le départage.
        if (!e) {
          distances.set(id, (distances.get(id) ?? 0) + Math.PI * RAYON_TERRE_KM);
          continue;
        }
        const d = distanceKm(e, m.lieu);
        const points = SERIES[m.serie].fois * pointsPour(d, (m.finA - e.heure) / duree);
        totaux.set(id, (totaux.get(id) ?? 0) + points);
        distances.set(id, (distances.get(id) ?? 0) + d);
        estimations.push({ joueurId: id, lat: e.lat, lon: e.lon, distanceKm: Math.round(d), points });
      }
      // Par points : la rapidité compte aussi, et un « +8 » au-dessus d’un « +9 » se lirait comme une erreur.
      estimations.sort((a, b) => b.points - a.points || a.distanceKm - b.distanceKm);
      m.estimations = estimations;
    };

    // On enchaîne les balades jusqu’aux 5 minutes, puis vient la dernière. Plus personne à attendre : on s’arrête là.
    const ouvrirManche = (): void => {
      const suivant = tirage[manches.length];
      const avant = mancheCourante()?.serie;
      if (!suivant || avant === "finale" || ctx.presents().size === 0) {
        mode = "fini";
        ctx.signaler.jeuTermine();
        return;
      }
      const maintenant = ctx.horloge.maintenant();
      const serie: SerieBalade = estDerniereManche(ctx, DUREES) ? "finale" : avancement(ctx, debutJeuA) < PART_PREMIERE ? "premiere" : "double";
      // Jamais au-delà de la fin du jeu imposée par le moteur.
      const finJeu = ctx.finJeuA() ?? Number.POSITIVE_INFINITY;
      const ouvertA = Math.min(maintenant + (manches.length === 0 ? PREMIER_CHARGEMENT_MS : CHARGEMENT_MS), finJeu);
      const finA = Math.min(ouvertA + SERIES[serie].devinetteMs, finJeu);
      manches.push({ ...suivant, serie, annonce: avant !== undefined && avant !== serie, ouvertA, finA, finRevelationA: 0, epingles: new Map(), estimations: null });
      mode = "devinette";
      afficherDevinette();
      poser(Math.max(0, finA - maintenant), reveler);
      if (toutLeMondeAPose()) reveler();
    };

    const reveler = (): void => {
      const m = mancheCourante();
      if (!m || mode !== "devinette") return;
      compter(m);
      mode = "revelation";
      m.finRevelationA = ctx.horloge.maintenant() + REVELATION_MS;
      afficherRevelation();
      poser(REVELATION_MS, ouvrirManche);
    };

    // Un joueur déconnecté ne bloque jamais la manche : on n’attend que ctx.presents().
    const toutLeMondeAPose = (): boolean => {
      const m = mancheCourante();
      if (!m) return false;
      return [...ctx.presents()].every((id) => m.epingles.has(id));
    };

    /** L’épingle la plus proche de toute la partie. */
    const laPlusProche = (): { joueurId: IdJoueur; distanceKm: number; ville: string } | null =>
      manches
        .flatMap((m) => (m.estimations ?? []).map((e) => ({ joueurId: e.joueurId, distanceKm: e.distanceKm, ville: m.lieu.ville })))
        .sort((a, b) => a.distanceKm - b.distanceKm)[0] ?? null;

    return {
      demarrerIntro() {
        const regle = ctx.dejaJoue ? RAPPEL : REGLE;
        const vueTele: VueTeleBaladeMystere = { etape: "intro", regle, rappel: ctx.dejaJoue };
        ctx.tele.afficher(vueTele);
        for (const id of ids) {
          const vue: VueTelephoneBaladeMystere = { etape: "intro", regle };
          ctx.telephone(id).afficher(vue);
        }
      },

      demarrerJeu() {
        debutJeuA = ctx.horloge.maintenant();
        ouvrirManche();
      },

      recevoir(joueur, message) {
        if (mode !== "devinette") return "Trop tard\u00A0: la manche est finie.";
        if (!ids.includes(joueur)) return undefined;
        if (!message || typeof message !== "object" || Array.isArray(message)) return "Épingle invalide.";
        const { manche, lat, lon } = message as Record<string, unknown>;
        if (typeof manche !== "number" || typeof lat !== "number" || typeof lon !== "number") return "Épingle invalide.";
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
          return "Épingle hors de la carte.";
        }
        const m = mancheCourante();
        if (!m || manche !== manches.length - 1) return "Trop tard\u00A0: la manche est finie.";
        if (ctx.horloge.maintenant() < m.ouvertA) return "Attends\u00A0: la balade commence.";
        if (m.epingles.has(joueur)) return "Ton épingle est déjà posée."; // on garde la première
        m.epingles.set(joueur, { lat: arrondi(lat, 4), lon: arrondi(lon, 4), heure: ctx.horloge.maintenant() });
        afficherDevinette();
        if (toutLeMondeAPose()) reveler();
        return undefined;
      },

      joueurDeconnecte() {
        // Le moteur a déjà retiré le joueur de ctx.presents().
        if (mode === "devinette" && toutLeMondeAPose()) reveler();
      },

      joueurReconnecte() {
        if (mode === "devinette") afficherDevinette();
        else if (mode === "revelation") afficherRevelation();
      },

      bonneReponse(): PositionBalade | undefined {
        const m = mancheCourante();
        return mode === "devinette" && m ? { lat: m.lieu.lat, lon: m.lieu.lon } : undefined;
      },

      terminer(): ResultatMiniJeu {
        minuteur?.annuler();
        // Fin forcée pendant une devinette : la manche en cours compte avec les épingles déjà posées.
        const m = mancheCourante();
        if (m && mode === "devinette") compter(m);
        mode = "fini";
        const ordre = classementTotaux();
        issue = issueDuClassement(totaux, ids.length, { regle: DEPARTAGE, personne: manches.some((x) => x.epingles.size > 0) ? PERSONNE_PROCHE : PERSONNE });
        const proche = laPlusProche();
        resultat = {
          classement: ordre,
          stats: Object.fromEntries(
            ordre.map((id) => [id, { points: totaux.get(id) ?? 0, distanceKm: Math.round(distances.get(id) ?? 0) }]),
          ),
          faitsMarquants: proche ? [`${ctx.joueurs.find((j) => j.id === proche.joueurId)?.pseudo ?? proche.joueurId} a posé son épingle à ${proche.distanceKm.toLocaleString("fr-FR")}\u00A0km de ${proche.ville}.`] : [],
        };
        return resultat;
      },

      demarrerResultats() {
        const classement = resultat?.classement ?? ids;
        const sansEpingle = manches.length * Math.PI * RAYON_TERRE_KM;
        const vueTele: VueTeleBaladeMystere = {
          etape: "resultats",
          classement: classement.map((id) => {
            const d = distances.get(id) ?? 0;
            return { joueurId: id, total: totaux.get(id) ?? 0, distanceTotaleKm: d >= sansEpingle ? null : Math.round(d) };
          }),
          issue,
          lieux: manches.map((x) => ({ ville: x.lieu.ville, pays: x.lieu.pays })),
          meilleure: laPlusProche(),
        };
        ctx.tele.afficher(vueTele);
        classement.forEach((id, i) => {
          const vue: VueTelephoneBaladeMystere = { etape: "resultats", rang: i + 1, total: totaux.get(id) ?? 0, issue };
          ctx.telephone(id).afficher(vue);
        });
      },

      detruire() {
        minuteur?.annuler();
        minuteur = null;
        mode = "fini";
      },
    };
  },

  messages: S.objet({ manche: S.entier(0, 200), lat: S.nombre(-90, 90), lon: S.nombre(-180, 180) }),

  bot,
};
