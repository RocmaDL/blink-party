// Module serveur du mini-jeu « Balade ministère » (créé par « npm run nouveau-mini-jeu »).
// Contrat v1 : ./contrat.ts et ./README.md. Guide : docs/ajouter-un-mini-jeu.md.
//
// Règle : une balade filmée (vidéo YouTube) passe à la télé ; chacun pose une épingle sur la carte du monde de son
// téléphone. Plus l’épingle est proche de l’endroit filmé, plus elle rapporte. Quatre balades, la dernière aux points doubles.
// Une épingle posée compte, même sans « J’ai fini » : le téléphone envoie chaque déplacement, on garde le dernier, et on
// prend ce qu’il y a sur la carte à la fin du temps. « J’ai fini » sert seulement à ne pas attendre, et se défait.
// Un mini-jeu JOUE ; le moteur décide de ce que ça rapporte. Il ne touche jamais aux pièces, Blinks, objets ni au plateau.
import {
  ID_BALADE_MYSTERE,
  type EstimationBalade,
  type IssueMiniJeu,
  type MessageBaladeMystere,
  type PositionBalade,
  type TourBalade,
  type VueTeleBaladeMystere,
  type VueTelephoneBaladeMystere,
} from "@blink/shared";
import type { BotMiniJeu, ContexteMiniJeu, IdJoueur, InstanceMiniJeu, MinuteurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { distanceKm, indicesPour, RAYON_TERRE_KM } from "./balade-mystere-indices.js";
import { LIEUX_BALADE, type LieuVideo } from "./balade-mystere-lieux.js";
import { issueDuClassement } from "./classement.js";
import { derniereManche, dureeJeuManches } from "./manches.js";
import { S } from "./schema.js";

const MANCHES = 4;
/**
 * Chargement de la vidéo au début de chaque manche : la télé la charge derrière un rideau, le chrono ne part qu’ensuite. Le
 * serveur ne sait pas quand la télé est prête (elle n’envoie rien) : le délai est fixe. La première n’a pas pu se lancer
 * pendant une révélation : 11 s couvrent aussi l’habillage que le lecteur YouTube montre à son démarrage (icône pause, titre),
 * qui s’efface 6 à 7 s après la création du lecteur (constaté le 21/12/2026).
 */
const PREMIER_CHARGEMENT_MS = 11_000;
/** Les suivantes sont lancées dès la révélation d’avant : elles tournent déjà. Avec elle, 15 s sans rien à faire, le plafond des normes. */
const CHARGEMENT_MS = 5_000;
/** Temps pour regarder et poser, au plus : la manche s’arrête dès que tous les présents ont fini. */
const DEVINETTE_MS = 90_000;
const DEVINETTE_ESSAI_MS = 60_000;
/** Un indice pour tous à ces moments de la devinette. */
const INDICES_MS = [35_000, 60_000] as const;
const INDICES_ESSAI_MS = [20_000, 40_000] as const;
const REVELATION_MS = 10_000;

/** La balade de l’entraînement : la ville que tout le monde sait placer. Elle ne revient pas dans le vrai jeu. */
const VILLE_ESSAI = "Paris";

const DUREE_JEU_S = dureeJeuManches(MANCHES, PREMIER_CHARGEMENT_MS + DEVINETTE_MS + REVELATION_MS); // 454 s

const POINTS_MAX = 1000;
/** Une épingle posée vaut toujours quelque chose, même aux antipodes. */
const POINTS_MIN = 50;
/** Sous cette distance, c’est la bonne ville : le doigt n’a pas à viser le monument. */
const PILE_KM = 50;
/** Au-delà, ce qui dépasse le plancher est divisé par e tous les 3 000 km : le bon pays vaut environ 850 points, le bon continent 500. */
const ECHELLE_KM = 3000;

const REGLE = "Une balade filmée passe à la télé\u00A0: pose ton épingle sur la carte, au plus près de l’endroit filmé.";
const RAPPEL = "Pose ton épingle au plus près de l’endroit filmé.";
const DEPARTAGE = "En cas d’égalité, la plus petite distance cumulée, puis un tirage au sort.";
const PERSONNE = "Personne n’a posé d’épingle\u00A0: rangs tirés au sort.";
const TROP_TARD = "Trop tard\u00A0: la manche est finie.";
const PAS_ENCORE = "Attends\u00A0: la balade commence.";

/** Points d’une épingle selon sa distance au lieu : 1 000 dans la ville, 984 à 100 km, 742 à 1 000 km, 232 à 5 000 km, 50 au pire. */
export function pointsPour(distance: number): number {
  return Math.round(POINTS_MIN + (POINTS_MAX - POINTS_MIN) * Math.exp(-Math.max(0, distance - PILE_KM) / ECHELLE_KM));
}

export { distanceKm };

interface Epingle extends PositionBalade {
  fini: boolean;
}

interface Manche {
  lieu: LieuVideo;
  debutVideo: number;
  derniere: boolean;
  /** Début de la manche, fin du chargement (départ du chrono) et fin de la devinette (ms, horloge du jeu). */
  debutA: number;
  ouvertA: number;
  finA: number;
  /** Fin de la révélation, une fois la devinette close. */
  finRevelationA: number;
  epingles: Map<IdJoueur, Epingle>;
  /** Phrases calculées depuis les coordonnées, et combien ont été données à tous. */
  indices: string[];
  indicesDonnes: number;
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
 * Un bot pose son épingle 8 à 30 s après le départ du chrono, parfois la déplace un peu, puis dit « J’ai fini » ; un sur sept
 * oublie, comme un joueur. Il vise un lieu connu, plus ou moins loin du bon : une épingle en pleine mer ne ressemblerait à
 * personne. À travers le réseau (simulateur), il n’a pas la bonne réponse et vise n’importe quelle ville.
 */
const bot: BotMiniJeu<VueTelephoneBaladeMystere, MessageBaladeMystere, PositionBalade> = {
  question: (vue) => (vue.etape === "devinette" ? `manche-${vue.manche}` : null),
  repondre({ vue, reponse, niveau, alea, maintenant }) {
    if (vue.etape !== "devinette" || vue.fini) return [];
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
    // Le doigt n’est pas précis : jusqu’à `ecart` degrés de chaque côté (2 degrés font environ 200 km).
    const autour = (p: PositionBalade, ecart: number): PositionBalade => ({
      lat: arrondi(Math.max(-85, Math.min(85, p.lat + (alea.suivant() * 2 - 1) * ecart)), 4),
      lon: arrondi(Math.max(-180, Math.min(180, p.lon + (alea.suivant() * 2 - 1) * ecart)), 4),
    });
    const { manche } = vue;
    const ouverture = Math.max(0, vue.ouvertA - maintenant);
    const auPlusTard = Math.max(8_000, Math.min(30_000, vue.finMancheA - vue.ouvertA - 12_000));
    const poseA = ouverture + alea.entier(8_000, auPlusTard);
    const premiere = autour(vise, 2);
    const etapes = [{ apresMs: poseA, message: { manche, ...premiere, verrou: false } }];
    const derniere = alea.suivant() < 0.4 ? autour(premiere, 0.5) : premiere;
    if (derniere !== premiere) etapes.push({ apresMs: poseA + alea.entier(1_500, 4_000), message: { manche, ...derniere, verrou: false } });
    if (alea.suivant() < 6 / 7) etapes.push({ apresMs: poseA + alea.entier(4_500, 9_000), message: { manche, ...derniere, verrou: true } });
    return etapes;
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
    manches: MANCHES,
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
    const essai = ctx.entrainement;

    // Tirage des lieux : tous distincts, chacun dans un autre pays, avec une seconde de départ hors générique.
    const tirage: { lieu: LieuVideo; debutVideo: number }[] = [];
    const restants = LIEUX_BALADE.filter((l) => (l.ville === VILLE_ESSAI) === essai);
    while (tirage.length < ctx.manches) {
      const ailleurs = restants.filter((l) => !tirage.some((t) => t.lieu.pays === l.pays));
      const lieu = ctx.alea.choisir(ailleurs.length > 0 ? ailleurs : LIEUX_BALADE);
      tirage.push({ lieu, debutVideo: ctx.alea.entier(Math.floor(lieu.dureeS * 0.15), Math.floor(lieu.dureeS * 0.7)) });
    }

    const manches: Manche[] = [];
    const totaux = new Map<IdJoueur, number>(ids.map((id) => [id, 0]));
    const distances = new Map<IdJoueur, number>(ids.map((id) => [id, 0]));
    let mode: "attente" | "devinette" | "revelation" | "fini" = "attente";
    let minuteurs: MinuteurMiniJeu[] = [];
    let resultat: ResultatMiniJeu | null = null;
    let issue: IssueMiniJeu = { gagnant: false, departage: PERSONNE };

    const mancheCourante = (): Manche | undefined => manches[manches.length - 1];
    const fois = (m: Manche): number => (m.derniere && !essai ? 2 : 1);
    const enTete = (m: Manche): TourBalade => ({ manche: manches.length - 1, manches: ctx.manches, fois: fois(m), derniere: m.derniere && !essai, entrainement: essai });

    const arreterMinuteurs = (): void => {
      minuteurs.forEach((x) => x.annuler());
      minuteurs = [];
    };

    const classementTotaux = (): IdJoueur[] =>
      ctx.classer(totaux, (a, b) => (distances.get(a) ?? 0) - (distances.get(b) ?? 0));

    const finis = (m: Manche): IdJoueur[] => ids.filter((id) => m.epingles.get(id)?.fini);
    const presents = (): IdJoueur[] => ids.filter((id) => ctx.presents().has(id));

    const montrerTele = (m: Manche): void => {
      const vue: VueTeleBaladeMystere = {
        etape: "jeu",
        mode: "devinette",
        ...enTete(m),
        video: { id: m.lieu.video, debut: m.debutVideo },
        ouvertA: m.ouvertA,
        son: ctx.reglages.sonTele,
        finMancheA: m.finA,
        chargementMs: m.ouvertA - m.debutA,
        devinetteMs: m.finA - m.ouvertA,
        poses: ids.filter((id) => m.epingles.has(id)),
        finis: finis(m),
        attendus: presents().filter((id) => !m.epingles.get(id)?.fini),
        indices: m.indices.slice(0, m.indicesDonnes),
        secours: m.indices,
        classement: m.derniere && !essai ? classementTotaux().map((id) => ({ joueurId: id, total: totaux.get(id) ?? 0 })) : null,
      };
      ctx.tele.afficher(vue);
    };

    const montrerTelephone = (m: Manche, id: IdJoueur): void => {
      const e = m.epingles.get(id);
      const attendus = presents();
      const vue: VueTelephoneBaladeMystere = {
        etape: "devinette",
        ...enTete(m),
        ouvertA: m.ouvertA,
        finMancheA: m.finA,
        epingle: e ? { lat: e.lat, lon: e.lon } : null,
        fini: e?.fini ?? false,
        finis: attendus.filter((x) => m.epingles.get(x)?.fini).length,
        presents: attendus.length,
        indices: m.indices.slice(0, m.indicesDonnes),
      };
      ctx.telephone(id).afficher(vue);
    };

    const afficherDevinette = (): void => {
      const m = mancheCourante();
      if (!m) return;
      montrerTele(m);
      for (const id of ids) montrerTelephone(m, id);
    };

    const lieuVisible = (l: LieuVideo) => ({ ville: l.ville, pays: l.pays, lat: l.lat, lon: l.lon, chaine: l.chaine });

    const afficherRevelation = (): void => {
      const m = mancheCourante();
      if (!m?.estimations) return;
      const lieu = lieuVisible(m.lieu);
      const suivant = tirage[manches.length];
      const ordre = classementTotaux();
      const vueTele: VueTeleBaladeMystere = {
        etape: "jeu",
        mode: "revelation",
        prochaine: suivant ? { id: suivant.lieu.video, debut: suivant.debutVideo, son: ctx.reglages.sonTele } : null,
        ...enTete(m),
        lieu,
        estimations: m.estimations,
        sansEpingle: ids.filter((id) => !m.epingles.has(id)),
        totaux: ordre.map((id) => ({ joueurId: id, total: totaux.get(id) ?? 0 })),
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
          rang: ordre.indexOf(id) + 1,
        };
        ctx.telephone(id).afficher(vue);
      }
    };

    /** Clôt la devinette en cours : calcule distances et points (une seule fois par manche), verrouillée ou non. */
    const compter = (m: Manche): void => {
      if (m.estimations) return;
      const estimations: EstimationBalade[] = [];
      for (const id of ids) {
        const e = m.epingles.get(id);
        // Sans épingle : aucun point, et la distance maximale possible pour le départage.
        if (!e) {
          distances.set(id, (distances.get(id) ?? 0) + Math.PI * RAYON_TERRE_KM);
          continue;
        }
        const d = distanceKm(e, m.lieu);
        const points = fois(m) * pointsPour(d);
        totaux.set(id, (totaux.get(id) ?? 0) + points);
        distances.set(id, (distances.get(id) ?? 0) + d);
        estimations.push({ joueurId: id, lat: e.lat, lon: e.lon, distanceKm: Math.round(d), points });
      }
      m.estimations = estimations.sort((a, b) => a.distanceKm - b.distanceKm);
    };

    const ouvrirManche = (): void => {
      const suivant = tirage[manches.length];
      // Plus de balade, ou plus personne à attendre : on s’arrête là.
      if (!suivant || ctx.presents().size === 0) {
        mode = "fini";
        ctx.signaler.jeuTermine();
        return;
      }
      const debutA = ctx.horloge.maintenant();
      const numero = manches.length + 1;
      const derniere = derniereManche(ctx, numero);
      const chargement = numero === 1 ? PREMIER_CHARGEMENT_MS : CHARGEMENT_MS;
      // Jamais au-delà de la fin du jeu imposée par le moteur.
      const finJeu = ctx.finJeuA() ?? Number.POSITIVE_INFINITY;
      const ouvertA = Math.min(debutA + chargement, finJeu);
      const finA = Math.min(ouvertA + (essai ? DEVINETTE_ESSAI_MS : DEVINETTE_MS), finJeu);
      const m: Manche = { ...suivant, derniere, debutA, ouvertA, finA, finRevelationA: 0, epingles: new Map(), indices: indicesPour(suivant.lieu), indicesDonnes: 0, estimations: null };
      manches.push(m);
      mode = "devinette";
      afficherDevinette();
      minuteurs = [
        ctx.horloge.apres(Math.max(0, finA - debutA), reveler),
        ...(essai ? INDICES_ESSAI_MS : INDICES_MS).flatMap((ms, i) => {
          const a = ouvertA + ms;
          if (a >= finA) return [];
          return [ctx.horloge.apres(a - debutA, () => {
            m.indicesDonnes = i + 1;
            afficherDevinette();
          })];
        }),
      ];
    };

    const reveler = (): void => {
      const m = mancheCourante();
      if (!m || mode !== "devinette") return;
      arreterMinuteurs();
      compter(m);
      mode = "revelation";
      m.finRevelationA = ctx.horloge.maintenant() + REVELATION_MS;
      afficherRevelation();
      minuteurs = [ctx.horloge.apres(REVELATION_MS, ouvrirManche)];
    };

    // Un joueur déconnecté ne bloque jamais la manche : on n’attend que les présents.
    const toutLeMondeAFini = (): boolean => {
      const m = mancheCourante();
      return m !== undefined && presents().every((id) => m.epingles.get(id)?.fini);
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
        ouvrirManche();
      },

      recevoir(joueur, message) {
        if (!ids.includes(joueur)) return undefined;
        const { manche, lat, lon, verrou } = (message ?? {}) as Partial<MessageBaladeMystere>;
        // Le cœur a déjà vérifié la forme (`messages`) ; le jeu se défend quand même s’il est appelé sans lui.
        if (typeof lat !== "number" || typeof lon !== "number" || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return "Épingle hors de la carte.";
        const m = mancheCourante();
        if (!m || mode !== "devinette" || manche !== manches.length - 1) return TROP_TARD;
        const avant = m.epingles.get(joueur);
        const ouverte = ctx.horloge.maintenant() >= m.ouvertA;
        const apres: Epingle = { lat: arrondi(lat, 4), lon: arrondi(lon, 4), fini: verrou === true && ouverte };
        m.epingles.set(joueur, apres);
        // La télé ne dit que qui a posé et qui a fini : une épingle déplacée ne la concerne pas.
        if (!avant || avant.fini !== apres.fini) montrerTele(m);
        // Les autres téléphones comptent seulement les « J’ai fini ».
        for (const id of ids) if (id === joueur || (avant?.fini ?? false) !== apres.fini) montrerTelephone(m, id);
        if (verrou && !ouverte) return PAS_ENCORE; // l’épingle, elle, est gardée
        if (toutLeMondeAFini()) reveler();
        return undefined;
      },

      joueurDeconnecte() {
        // Le moteur a déjà retiré le joueur de ctx.presents().
        const m = mancheCourante();
        if (mode !== "devinette" || !m) return;
        if (ctx.horloge.maintenant() >= m.ouvertA && toutLeMondeAFini()) reveler();
        else afficherDevinette();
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
        arreterMinuteurs();
        // Fin forcée pendant une devinette : la manche en cours compte avec les épingles déjà posées.
        const m = mancheCourante();
        if (m && mode === "devinette") compter(m);
        mode = "fini";
        const ordre = classementTotaux();
        issue = issueDuClassement(totaux, ids.length, { regle: DEPARTAGE, personne: PERSONNE });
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
        arreterMinuteurs();
        mode = "fini";
      },
    };
  },

  messages: S.objet({ manche: S.entier(0, 20), lat: S.nombre(-90, 90), lon: S.nombre(-180, 180), verrou: S.booleen() }),

  bot,
};
