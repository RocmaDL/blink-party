// Module serveur du mini-jeu « Balade mystère » (créé par « npm run nouveau-mini-jeu »).
// Contrat v1 : ./contrat.ts et ./README.md. Guide : docs/ajouter-un-mini-jeu.md.
//
// Règle : une balade filmée (vidéo YouTube) passe à la télé ; chacun pose une épingle sur la carte du monde de son
// téléphone. Plus l’épingle est proche de l’endroit filmé, plus elle rapporte (1 000 points au plus), avec un bonus
// de rapidité de 10 % au plus. Trois manches, chacune suivie d’une révélation sur la carte de la télé.
// Un mini-jeu JOUE ; le moteur décide de ce que ça rapporte. Il ne touche jamais aux pièces, Blinks, objets ni au plateau.
import {
  BALADE_MYSTERE_MANCHES,
  ID_BALADE_MYSTERE,
  type EstimationBalade,
  type PositionBalade,
  type VueTeleBaladeMystere,
  type VueTelephoneBaladeMystere,
} from "@blink/shared";
import type { ContexteMiniJeu, IdJoueur, InstanceMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { LIEUX_BALADE, type LieuVideo } from "./balade-mystere-lieux.js";
import { S } from "./schema.js";

/**
 * Chargement de la vidéo au début de chaque manche : la télé la charge derrière « La balade commence… », le chrono
 * ne part qu’ensuite. Le serveur ne sait pas quand la télé est prête (elle n’envoie rien) : le délai est fixe.
 * 8 s couvrent aussi l’habillage que le lecteur YouTube montre seul au démarrage (icône pause au centre, titre,
 * logo), qui s’efface 6 à 7 s après la création du lecteur (constaté le 21/12/2026).
 */
const CHARGEMENT_MS = 8_000;
/** Temps pour regarder la vidéo et poser son épingle, une fois la vidéo chargée. */
const DEVINETTE_MS = 32_000;
/** Durée de la révélation qui suit chaque manche. */
const REVELATION_MS = 10_000;
const MANCHE_MS = CHARGEMENT_MS + DEVINETTE_MS + REVELATION_MS;
const DUREE_JEU_S = (BALADE_MYSTERE_MANCHES * MANCHE_MS) / 1000; // 150 s
/** Points d’une épingle posée pile au bon endroit, avant le bonus de rapidité. */
const POINTS_MAX = 1000;
/** Distance (km) qui divise les points par e : 100 km ≈ 951 points, 1 000 km ≈ 607, 5 000 km ≈ 82. */
const ECHELLE_KM = 2000;
/** Bonus de rapidité : jusqu’à 10 % des points, selon le temps restant à la pose. */
const BONUS_RAPIDITE = 0.1;
const RAYON_TERRE_KM = 6371;

const REGLE = "Une balade filmée passe à la télé : pose ton épingle sur la carte, au plus près de l’endroit filmé.";
const RAPPEL = "Pose ton épingle au plus près de l’endroit filmé.";

/** Distance du grand cercle entre deux positions, en kilomètres (formule de haversine). */
export function distanceKm(a: PositionBalade, b: PositionBalade): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * RAYON_TERRE_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Points d’une épingle : décroissance avec la distance, plus le bonus selon la part de temps restant (0 à 1). */
export function pointsPour(distance: number, partRestante: number): number {
  const base = POINTS_MAX * Math.exp(-distance / ECHELLE_KM);
  const bonus = base * BONUS_RAPIDITE * Math.max(0, Math.min(1, partRestante));
  return Math.round(base + bonus);
}

interface Epingle extends PositionBalade {
  heure: number;
}

interface Manche {
  lieu: LieuVideo;
  debutVideo: number;
  /** Fin du chargement, donc départ du chrono, et fin de la devinette (ms, horloge du jeu). */
  ouvertA: number;
  finA: number;
  epingles: Map<IdJoueur, Epingle>;
  /** Estimations calculées à la clôture de la devinette. */
  estimations: EstimationBalade[] | null;
}

function arrondi(x: number, chiffres: number): number {
  const f = 10 ** chiffres;
  return Math.round(x * f) / f;
}

export const baladeMystere: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    absent: "dernier",
    id: ID_BALADE_MYSTERE,
    nom: { fr: "Balade mystère" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 8,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: "En cas d’égalité, la plus petite distance cumulée sur les trois manches." },
    // La télé joue le son de la vidéo si la partie l’autorise ; le jeu reste jouable sans.
    besoins: [],
    contenuRenouvelable: true,
    sourceContenu: "Balades filmées sur YouTube (lecteur intégré), crédit de la chaîne affiché à chaque révélation.",
    etiquettes: ["géographie", "vidéo", "carte"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    const ids = ctx.joueurs.map((j) => j.id);

    // Tirage des lieux : trois lieux distincts, chacun avec une seconde de départ hors générique.
    const restants = [...LIEUX_BALADE];
    const tirage: { lieu: LieuVideo; debutVideo: number }[] = [];
    for (let i = 0; i < BALADE_MYSTERE_MANCHES && restants.length > 0; i++) {
      const lieu = restants.splice(ctx.alea.entier(0, restants.length - 1), 1)[0]!;
      const debutVideo = ctx.alea.entier(Math.floor(lieu.dureeS * 0.15), Math.floor(lieu.dureeS * 0.7));
      tirage.push({ lieu, debutVideo });
    }

    const manches: Manche[] = [];
    const totaux = new Map<IdJoueur, number>(ids.map((id) => [id, 0]));
    const distances = new Map<IdJoueur, number>(ids.map((id) => [id, 0]));
    let mode: "attente" | "devinette" | "revelation" | "fini" = "attente";
    let minuteur: { annuler(): void } | null = null;
    let resultat: ResultatMiniJeu | null = null;

    const mancheCourante = (): Manche | undefined => manches[manches.length - 1];

    const poser = (ms: number, rappel: () => void): void => {
      minuteur?.annuler();
      minuteur = ctx.horloge.apres(ms, rappel);
    };

    const classementTotaux = (): IdJoueur[] =>
      ctx.classer(totaux, (a, b) => (distances.get(a) ?? 0) - (distances.get(b) ?? 0));

    const afficherDevinette = (): void => {
      const m = mancheCourante();
      if (!m) return;
      const vueTele: VueTeleBaladeMystere = {
        etape: "jeu",
        mode: "devinette",
        manche: manches.length - 1,
        totalManches: tirage.length,
        video: { id: m.lieu.video, debut: m.debutVideo },
        ouvertA: m.ouvertA,
        son: ctx.reglages.sonTele,
        finMancheA: m.finA,
        repondus: ids.filter((id) => m.epingles.has(id)),
      };
      ctx.tele.afficher(vueTele);
      for (const id of ids) {
        const e = m.epingles.get(id);
        const vue: VueTelephoneBaladeMystere = {
          etape: "devinette",
          manche: manches.length - 1,
          totalManches: tirage.length,
          ouvertA: m.ouvertA,
          finMancheA: m.finA,
          envoye: e ? { lat: e.lat, lon: e.lon } : null,
        };
        ctx.telephone(id).afficher(vue);
      }
    };

    const lieuVisible = (l: LieuVideo) => ({ ville: l.ville, pays: l.pays, lat: l.lat, lon: l.lon, chaine: l.chaine });

    const afficherRevelation = (finRevelationA: number): void => {
      const m = mancheCourante();
      if (!m?.estimations) return;
      const lieu = lieuVisible(m.lieu);
      const vueTele: VueTeleBaladeMystere = {
        etape: "jeu",
        mode: "revelation",
        manche: manches.length - 1,
        totalManches: tirage.length,
        lieu,
        estimations: m.estimations,
        totaux: classementTotaux().map((id) => ({ joueurId: id, total: totaux.get(id) ?? 0 })),
        finRevelationA,
      };
      ctx.tele.afficher(vueTele);
      for (const id of ids) {
        const vue: VueTelephoneBaladeMystere = {
          etape: "revelation",
          manche: manches.length - 1,
          totalManches: tirage.length,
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
        const points = pointsPour(d, (m.finA - e.heure) / duree);
        totaux.set(id, (totaux.get(id) ?? 0) + points);
        distances.set(id, (distances.get(id) ?? 0) + d);
        estimations.push({ joueurId: id, lat: e.lat, lon: e.lon, distanceKm: Math.round(d), points });
      }
      estimations.sort((a, b) => a.distanceKm - b.distanceKm || b.points - a.points);
      m.estimations = estimations;
    };

    const ouvrirManche = (): void => {
      const suivant = tirage[manches.length];
      if (!suivant) {
        mode = "fini";
        ctx.signaler.jeuTermine();
        return;
      }
      const maintenant = ctx.horloge.maintenant();
      // Jamais au-delà de la fin du jeu imposée par le moteur.
      const finJeu = ctx.finJeuA() ?? Number.POSITIVE_INFINITY;
      const ouvertA = Math.min(maintenant + CHARGEMENT_MS, finJeu);
      const finA = Math.min(ouvertA + DEVINETTE_MS, finJeu);
      manches.push({ ...suivant, ouvertA, finA, epingles: new Map(), estimations: null });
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
      const finRevelationA = ctx.horloge.maintenant() + REVELATION_MS;
      afficherRevelation(finRevelationA);
      poser(REVELATION_MS, ouvrirManche);
    };

    // Un joueur déconnecté ou un bot passif ne bloque jamais la manche : on n’attend que ctx.presents().
    const toutLeMondeAPose = (): boolean => {
      const m = mancheCourante();
      if (!m) return false;
      return [...ctx.presents()].every((id) => m.epingles.has(id));
    };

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
        ouvrirManche();
      },

      recevoir(joueur, message) {
        if (mode !== "devinette") return undefined; // épingle en retard ou en avance : ignorée sans bruit
        if (!ids.includes(joueur)) return undefined;
        if (!message || typeof message !== "object" || Array.isArray(message)) return "Épingle invalide.";
        const { manche, lat, lon } = message as Record<string, unknown>;
        if (typeof manche !== "number" || typeof lat !== "number" || typeof lon !== "number") return "Épingle invalide.";
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
          return "Épingle hors de la carte.";
        }
        const m = mancheCourante();
        if (!m || manche !== manches.length - 1) return undefined; // message d’une autre manche
        if (ctx.horloge.maintenant() < m.ouvertA) return undefined; // vidéo encore en chargement
        if (m.epingles.has(joueur)) return undefined; // déjà posée : on garde la première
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
        else if (mode === "revelation") {
          const m = mancheCourante();
          if (m) afficherRevelation(ctx.horloge.maintenant() + REVELATION_MS);
        }
      },

      terminer(): ResultatMiniJeu {
        minuteur?.annuler();
        // Fin forcée pendant une devinette : la manche en cours compte avec les épingles déjà posées.
        const m = mancheCourante();
        if (m && mode === "devinette") compter(m);
        mode = "fini";
        const ordre = classementTotaux();
        const lieuxJoues = manches.map((x) => x.lieu.ville);
        resultat = {
          classement: ordre,
          stats: Object.fromEntries(
            ordre.map((id) => [id, { points: totaux.get(id) ?? 0, distanceKm: Math.round(distances.get(id) ?? 0) }]),
          ),
          faitsMarquants: lieuxJoues.length > 0 ? [`Balades à ${lieuxJoues.join(", ")}.`] : [],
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
          lieux: manches.map((x) => ({ ville: x.lieu.ville, pays: x.lieu.pays })),
        };
        ctx.tele.afficher(vueTele);
        classement.forEach((id, i) => {
          const vue: VueTelephoneBaladeMystere = { etape: "resultats", rang: i + 1, total: totaux.get(id) ?? 0 };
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

  messages: S.objet({ manche: S.entier(0, 20), lat: S.nombre(-90, 90), lon: S.nombre(-180, 180) }),

  // Bots : ils ne connaissent pas le lieu et visent une grande ville au hasard, un peu de travers. La durée réelle
  // d’une manche dépend des autres joueurs ; chaque bot répète donc son épingle sur toute la plage où la manche peut
  // se jouer (le serveur garde la première épingle reçue pendant la bonne manche, ignore les autres).
  strategieBot: ({ alea, dureeJeuMs }) => {
    const villes: PositionBalade[] = [
      { lat: 48.86, lon: 2.35 },
      { lat: 40.71, lon: -74.0 },
      { lat: 35.68, lon: 139.65 },
      { lat: -23.55, lon: -46.63 },
      { lat: 30.04, lon: 31.24 },
      { lat: 19.08, lon: 72.88 },
      { lat: -33.87, lon: 151.21 },
      { lat: 55.76, lon: 37.62 },
    ];
    const etapes: { apresMs: number; message: unknown }[] = [];
    const parManche = 15;
    for (let k = 0; k < BALADE_MYSTERE_MANCHES; k++) {
      const visee = alea.choisir(villes);
      const message = {
        manche: k,
        lat: arrondi(Math.max(-90, Math.min(90, visee.lat + (alea.suivant() - 0.5) * 30)), 4),
        lon: arrondi(Math.max(-180, Math.min(180, visee.lon + (alea.suivant() - 0.5) * 40)), 4),
      };
      // Au plus tôt : toutes les devinettes précédentes closes dès l’ouverture, plus 6 s pour regarder.
      const auPlusTot = k * (CHARGEMENT_MS + REVELATION_MS) + CHARGEMENT_MS + 6000;
      // Au plus tard : la manche suit son horaire nominal ; le bot pose avant la fin de la devinette.
      const auPlusTard = Math.min(dureeJeuMs, k * MANCHE_MS + CHARGEMENT_MS + DEVINETTE_MS - 3000);
      const pas = Math.max(500, (auPlusTard - auPlusTot) / parManche);
      for (let i = 0; i < parManche; i++) {
        const apresMs = Math.round(auPlusTot + i * pas + alea.suivant() * pas * 0.5);
        if (apresMs < dureeJeuMs) etapes.push({ apresMs, message });
      }
    }
    return etapes;
  },
};
