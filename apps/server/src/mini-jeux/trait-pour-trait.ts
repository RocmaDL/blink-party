// Mini-jeu « Trait pour trait » : un joueur dessine un mot au doigt, la télé montre le trait en direct, les autres l’écrivent.
// Contrat : docs/mini-jeux/README.md. Critères de qualité : docs/mini-jeux/normes.md.
//
// Chacun dessine une fois : `manches` ne dépend pas du nombre de joueurs, c’est donc une manche, un tour de table.
// Un dessin : le choix d’un mot parmi trois (60 s), le dessin (90 s au plus, fini dès que tout le monde a trouvé), la révélation.
// Sans choix, ce joueur passe son tour. Les lettres tombent peu à peu dans leurs cases ; aucun thème, aucun autre indice.
// Points : 100 pour une réponse immédiate, 50 à la dernière seconde. Le dessinateur gagne la moyenne de ce que gagnent ceux
// qui cherchent : dessiner vaut exactement autant que deviner. Feuille blanche ou mot introuvable : rien.
// Mots : trait-pour-trait-mots.ts et -tirage.ts. Feuille : -feuille.ts. Bots : -bot.ts et -dessins.ts.
import {
  ID_TRAIT_POUR_TRAIT,
  TRAIT_MOT_MAX,
  TRAIT_POINTS_MAX,
  TRAIT_POINTS_PAR_MESSAGE,
  TRAIT_COULEURS,
  TRAIT_TAILLES,
  type CaseMot,
  type DonneesDessin,
  type IssueMiniJeu,
  type JoueurTrait,
  type Souvenir,
  type TourTrait,
  type VueTeleTrait,
  type VueTelephoneTrait,
} from "@blink/shared";
import { issueDuClassement } from "./classement.js";
import type { ContexteMiniJeu, IdJoueur, InstanceMiniJeu, MinuteurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { S } from "./schema.js";
import { botTraitPourTrait } from "./trait-pour-trait-bot.js";
import { estNumero, estPortion, Feuille } from "./trait-pour-trait-feuille.js";
import { compacter, juger, type MotTrait } from "./trait-pour-trait-mots.js";
import { creerTirage, partDeLaLettre } from "./trait-pour-trait-tirage.js";
import { DUREE_JEU_MAX_S } from "./verification.js";

const REGLE = "Un joueur dessine un mot, les autres l’écrivent\u00a0: plus vite c’est trouvé, plus ça rapporte.";
const RAPPEL = "Devine le dessin le plus vite possible, ou fais deviner le tien.";
const DEPARTAGE = "À égalité\u00a0: le plus de mots trouvés, puis les réponses les plus rapides.";
const PERSONNE = "Personne n’a trouvé de mot\u00a0: rangs tirés au sort.";
const INVALIDE = "Message invalide.";
const PAS_TON_CHOIX = "Ce n’est pas à toi de choisir le mot.";
const PAS_TON_DESSIN = "Ce n’est pas à toi de dessiner.";
const TU_DESSINES = "Tu dessines\u00a0: laisse les autres chercher.";
const PAS_COMMENCE = "Attends le début du dessin.";
const DEJA_TROUVE = "Tu as déjà trouvé le mot.";
const USE = "Crayon usé\u00a0: annule ou efface pour continuer.";

/** Durées en ms. */
const D = {
  choix: 60_000,
  dessin: 90_000,
  revelation: 5_000,
  /** « Léa passe son tour » : le temps de le lire. */
  passe: 3_000,
  /** Dessinateur parti : on l’attend ce temps, puis un autre dessine. */
  absent: 6_000,
  /** Le moteur ne doit jamais couper la dernière révélation. */
  marge: 1_000,
} as const;
/** À partir de sept, si la table met longtemps à choisir, le temps se partage ; personne n’a jamais moins que ça. */
const PLANCHER = { choix: 20_000, dessin: 40_000 } as const;
const TOUR_MIN_MS = PLANCHER.choix + PLANCHER.dessin + D.revelation;
/** Ce qu’un choix prend d’habitude : de quoi donner 90 s au premier dessin sans voler le dernier. */
const CHOIX_COURANT_MS = 18_000;
/** L’entraînement tient en 90 s : un seul dessin. */
const ESSAI = { choix: 25_000, dessin: 50_000 } as const;

/** La télé reçoit au plus cinq vues par seconde pendant le dessin. */
const TELE_MS = 200;
/** Ceux qui cherchent reçoivent le dessin sur leur téléphone, à ce rythme au plus : assez pour suivre, sans noyer le réseau. */
const DEVINE_MS = 500;
/** Le téléphone du dessinateur reçoit au plus à ce rythme la feuille du serveur : il y voit ce qui s’est perdu, et le renvoie. */
const ACCUSE_MS = 2_000;
/** Un message arrivé moins longtemps que ça avant l’accusé peut avoir été suivi d’un autre, perdu : on en renvoie un dernier. */
const ACCUSE_FRAIS_MS = 1_000;
const ESSAIS_MONTRES = 5;
const GAIN_MIN = 50;
const GAIN_MAX = 100;
/** L’initiale ne tombe jamais avant cette part du temps de dessin. */
const MI_TEMPS = 0.5;

const borner = (n: number, min: number, max: number): number => Math.max(min, Math.min(max, n));

interface Joueur {
  id: IdJoueur;
  bot: boolean;
  points: number;
  trouves: number;
  /** Temps mis à trouver, tous dessins compris : départage. */
  tempsMs: number;
}

type Etape = "intro" | "choix" | "dessin" | "revelation" | "passe" | "fini";

export const traitPourTrait: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    absent: "dernier",
    id: ID_TRAIT_POUR_TRAIT,
    nom: { fr: "Trait pour trait" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 10,
    manches: 1,
    dureeJeuSecondes: DUREE_JEU_MAX_S,
    dureeMaxSecondes: DUREE_JEU_MAX_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: DEPARTAGE },
    besoins: ["saisieTexte"],
    contenuRenouvelable: true,
    sourceContenu: "Mots et dessins écrits pour ce jeu, hors ligne.",
    etiquettes: ["dessin", "mots", "rapidite"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    const joueurs = ctx.joueurs.map((j): Joueur => ({ id: j.id, bot: j.bot === true, points: 0, trouves: 0, tempsMs: 0 }));
    const parId = new Map(joueurs.map((j) => [j.id, j]));
    const joueur = (id: IdJoueur): Joueur => parId.get(id) as Joueur;
    const tirage = creerTirage(ctx, joueurs.some((j) => j.bot));
    const essai = ctx.entrainement;
    /** L’ordre des dessinateurs, tiré au sort. À l’entraînement, un seul dessin : plutôt celui d’une personne que d’un bot. */
    const ordre = ctx.classer(new Map(joueurs.map((j) => [j.id, ctx.alea.suivant() - (essai && j.bot ? 1 : 0)]))).map(joueur);
    const maintenant = (): number => ctx.horloge.maintenant();

    let etape: Etape = "intro";
    let minuteur: MinuteurMiniJeu | null = null;
    let minuteurLettre: MinuteurMiniJeu | null = null;
    let minuteurAbsent: MinuteurMiniJeu | null = null;
    let minuteurTele: MinuteurMiniJeu | null = null;
    let teleA = Number.NEGATIVE_INFINITY;
    let minuteurDevine: MinuteurMiniJeu | null = null;
    let minuteurAccuse: MinuteurMiniJeu | null = null;
    /** Dernier message de dessin arrivé, même sans effet visible. */
    let dessinRecuA = 0;
    let finUtileA = 0;

    /** Ceux qui ont encore à dessiner. */
    let file: Joueur[] = [];
    /** Tours finis, dessinés ou passés. */
    let faits = 0;

    let infos: TourTrait = { tour: 0, titre: "", dessinateurId: "", essai };
    let dessinateur: Joueur | null = null;
    let propositions: MotTrait[] = [];
    let mot: MotTrait | null = null;
    let feuille = new Feuille();
    let commence = false;
    let visibles = new Set<number>();
    let debutA = 0;
    let finA = 0;
    let dureeMs = 0;
    let trouvailles = new Map<IdJoueur, { rang: number; gain: number; ms: number }>();
    let gains = new Map<IdJoueur, number>();
    let numeroEssai = 0;
    let essais: { id: number; joueurId: IdJoueur; mot: string }[] = [];
    let mesEssais = new Map<IdJoueur, Extract<VueTelephoneTrait, { etape: "devine" }>["dernier"]>();

    /** Tous les dessins de la partie : les souvenirs, et le mieux deviné. */
    const dessins: (DonneesDessin & { dessinateurId: IdJoueur; gain: number })[] = [];
    let classement: IdJoueur[] = [];
    let issue: IssueMiniJeu = { gagnant: false, departage: null };

    const present = (j: Joueur): boolean => ctx.presents().has(j.id);
    /** Ceux qui comptent sur ce dessin : présents, ou partis après avoir trouvé. */
    const chercheurs = (): Joueur[] => joueurs.filter((j) => j !== dessinateur && (present(j) || trouvailles.has(j.id)));
    const programmer = (ms: number, suite: () => void): void => {
      minuteur?.annuler();
      minuteur = ctx.horloge.apres(Math.max(0, Math.round(ms)), suite);
    };
    const arreter = (): void => {
      for (const m of [minuteur, minuteurLettre, minuteurAbsent, minuteurTele, minuteurDevine, minuteurAccuse]) m?.annuler();
      minuteur = minuteurLettre = minuteurAbsent = minuteurTele = minuteurDevine = minuteurAccuse = null;
    };
    const classer = (): IdJoueur[] =>
      ctx.classer(new Map(joueurs.map((j) => [j.id, j.points])), (a, b) => joueur(b).trouves - joueur(a).trouves || joueur(a).tempsMs - joueur(b).tempsMs);

    // ─── Vues ─────────────────────────────────────────────────────────────────────────────────────────────────────
    const vueJoueurs = (): JoueurTrait[] => joueurs.map((j) => ({ joueurId: j.id, points: j.points, trouve: trouvailles.get(j.id)?.rang ?? null }));
    const lettreEn = (i: number): string => (mot as MotTrait).mot[i] as string;
    const estLettre = (l: string): boolean => compacter(l) !== "";
    const cases = (): CaseMot[] =>
      [...(mot as MotTrait).mot].map((lettre, i) => (!estLettre(lettre) ? { lettre, separateur: true } : { lettre: visibles.has(i) ? lettre : null }));

    const afficherTele = (): void => {
      minuteurTele?.annuler();
      minuteurTele = null;
      teleA = maintenant();
      let vue: VueTeleTrait;
      if (etape === "choix") vue = { ...infos, etape: "jeu", mode: "choix", joueurs: vueJoueurs(), finA, dureeMs };
      else if (etape === "passe") vue = { ...infos, etape: "jeu", mode: "passe", joueurs: vueJoueurs() };
      else if (etape === "dessin")
        vue = { ...infos, etape: "jeu", mode: "dessin", joueurs: vueJoueurs(), traits: feuille.lire(), cases: cases(), essais, finA, dureeMs };
      else if (etape === "revelation") {
        const liste = joueurs.map((j) => ({ joueurId: j.id, gain: gains.get(j.id) ?? 0 })).sort((a, b) => b.gain - a.gain);
        vue = { ...infos, etape: "jeu", mode: "revelation", joueurs: vueJoueurs(), traits: feuille.lire(), mot: (mot as MotTrait).mot, gains: liste, finA, dureeMs };
      } else return;
      ctx.tele.afficher(vue);
    };
    /** Pendant le dessin : tout de suite si la dernière vue est assez vieille, sinon dès qu’elle le sera. Rien ne se perd. */
    const rafraichirTele = (): void => {
      const attente = teleA + TELE_MS - maintenant();
      if (attente <= 0) afficherTele();
      else minuteurTele ??= ctx.horloge.apres(attente, afficherTele);
    };

    const afficherTelephone = (j: Joueur): void => {
      let vue: VueTelephoneTrait;
      if (etape === "choix") vue = { ...infos, etape: "choix", mots: j === dessinateur ? propositions.map((m) => m.mot) : null, finA, dureeMs };
      else if (etape === "passe") vue = { ...infos, etape: "passe" };
      else if (etape === "dessin" && j === dessinateur)
        vue = { ...infos, etape: "dessine", mot: (mot as MotTrait).mot, traits: feuille.lire(), trouves: trouvailles.size, sur: chercheurs().length, finA, dureeMs };
      else if (etape === "dessin") {
        const t = trouvailles.get(j.id);
        const dernier = mesEssais.get(j.id) ?? null;
        vue = { ...infos, etape: "devine", traits: t ? [] : feuille.lire(), commence, cases: cases(), dernier, trouve: t?.rang ?? null, gain: t?.gain ?? 0, finA, dureeMs };
      } else if (etape === "revelation") vue = { ...infos, etape: "revelation", mot: (mot as MotTrait).mot, gain: gains.get(j.id) ?? 0, points: j.points, rang: classer().indexOf(j.id) + 1 };
      else return;
      ctx.telephone(j.id).afficher(vue);
    };
    const afficherTout = (): void => {
      afficherTele();
      joueurs.forEach(afficherTelephone);
    };
    const rafraichirDevines = (): void => {
      minuteurDevine ??= ctx.horloge.apres(DEVINE_MS, () => {
        minuteurDevine = null;
        for (const j of joueurs) if (j !== dessinateur && !trouvailles.has(j.id)) afficherTelephone(j);
      });
    };

    // ─── Déroulement ──────────────────────────────────────────────────────────────────────────────────────────────
    const prochain = (): void => {
      arreter();
      const suivant = file.find(present);
      const tropTard = finUtileA - maintenant() < TOUR_MIN_MS - PLANCHER.dessin / 2;
      if (!suivant || tropTard || (essai && faits > 0)) return finir();
      const restants = file.filter(present).length;
      file = file.filter((j) => j !== suivant);
      commencer(suivant, restants);
    };

    /** `restants` : combien de joueurs présents ont encore à dessiner, celui-ci compris. */
    const commencer = (j: Joueur, restants: number): void => {
      dessinateur = j;
      infos = { ...infos, tour: infos.tour + 1, titre: essai ? "Dessin d’essai" : `Dessin ${faits + 1} sur ${faits + restants}`, dessinateurId: j.id };
      propositions = tirage.proposer(j.bot, essai);
      mot = null;
      feuille = new Feuille();
      commence = false;
      visibles = new Set();
      trouvailles = new Map();
      gains = new Map();
      essais = [];
      mesEssais = new Map();
      etape = "choix";
      const place = finUtileA - maintenant() - restants * TOUR_MIN_MS + PLANCHER.choix;
      dureeMs = essai ? ESSAI.choix : Math.round(borner(place, PLANCHER.choix, D.choix));
      finA = maintenant() + dureeMs;
      afficherTout();
      programmer(dureeMs, passer);
    };

    /** Pas de choix à temps : ni mot imposé, ni feuille blanche. Le suivant prend le crayon. */
    const passer = (): void => {
      arreter();
      faits++;
      etape = "passe";
      afficherTout();
      programmer(D.passe, prochain);
    };

    const choisir = (i: number): void => {
      mot = propositions[i] as MotTrait;
      tirage.retirer(mot);
      etape = "dessin";
      debutA = maintenant();
      dureeMs = essai ? ESSAI.dessin : tempsDeDessin(file.filter(present).length);
      finA = debutA + dureeMs;
      afficherTout();
      programmer(dureeMs, reveler);
      programmerLettre();
    };
    /** 90 s, ou une part égale de ce qui reste quand il manque du temps. `apres` : combien de joueurs dessinent encore ensuite. */
    const tempsDeDessin = (apres: number): number => {
      const reste = finUtileA - maintenant();
      const part = (reste - (apres + 1) * D.revelation - apres * CHOIX_COURANT_MS) / (apres + 1);
      const possible = reste - D.revelation - apres * TOUR_MIN_MS;
      return Math.round(Math.min(reste - D.revelation, Math.max(PLANCHER.dessin, Math.min(possible, part, D.dessin))));
    };

    // ─── Lettres ──────────────────────────────────────────────────────────────────────────────────────────────────
    const programmerLettre = (): void => {
      const part = partDeLaLettre(visibles.size, (mot as MotTrait).formes[0]!.length);
      if (part === null) return;
      minuteurLettre = ctx.horloge.apres(Math.max(0, debutA + part * dureeMs - maintenant()), () => {
        devoiler(part);
        programmerLettre();
      });
    };
    const devoiler = (part: number): void => {
      const cachees = [...(mot as MotTrait).mot].flatMap((l, i) => (estLettre(l) && !visibles.has(i) && (i > 0 || part >= MI_TEMPS) ? [i] : []));
      const vues = new Set([...visibles].map(lettreEn));
      // Une lettre déjà tombée ailleurs dans le mot n’apprend presque rien : une autre d’abord.
      const neuves = cachees.filter((i) => !vues.has(lettreEn(i)));
      visibles.add(ctx.alea.choisir(neuves.length > 0 ? neuves : cachees));
      rafraichirTele();
      for (const j of joueurs) if (j !== dessinateur) afficherTelephone(j);
    };

    // ─── Fin d’un dessin ──────────────────────────────────────────────────────────────────────────────────────────
    const regler = (): void => {
      const cherchent = chercheurs();
      const total = [...trouvailles.values()].reduce((s, t) => s + t.gain, 0);
      const j = dessinateur as Joueur;
      const duDessin = commence && cherchent.length > 0 ? Math.round(total / cherchent.length) : 0;
      gains.set(j.id, duDessin);
      for (const [id, t] of trouvailles) {
        gains.set(id, t.gain);
        joueur(id).trouves++;
        joueur(id).tempsMs += t.ms;
      }
      for (const [id, gain] of gains) joueur(id).points += gain;
      faits++;
      if (commence) dessins.push({ dessinateurId: j.id, mot: (mot as MotTrait).mot, traits: feuille.lire(), trouves: trouvailles.size, gain: duDessin });
    };
    const reveler = (): void => {
      arreter();
      regler();
      etape = "revelation";
      dureeMs = D.revelation;
      finA = maintenant() + dureeMs;
      afficherTout();
      programmer(dureeMs, prochain);
    };
    /** Tout le monde a trouvé : inutile d’attendre. Seul devant sa feuille, le dessinateur garde son temps. */
    const verifierTrouve = (): void => {
      if (etape === "dessin" && trouvailles.size > 0 && chercheurs().every((j) => trouvailles.has(j.id))) reveler();
    };
    /** Le dessinateur n’est pas revenu : ce dessin ne compte pas, un autre dessine. S’il revient, il passera en dernier. */
    const annulerDessin = (): void => {
      if (essai) return finir();
      file.push(dessinateur as Joueur);
      prochain();
    };
    const finir = (): void => {
      arreter();
      etape = "fini";
      ctx.signaler.jeuTermine();
    };
    /** Le dessin trouvé par le plus de monde ; à égalité, le plus vite. */
    const mieuxDevine = () => dessins.filter((d) => d.trouves > 0).sort((a, b) => b.trouves - a.trouves || b.gain - a.gain)[0] ?? null;

    // ─── Messages ─────────────────────────────────────────────────────────────────────────────────────────────────
    const repondre = (j: Joueur, texte: string): string | undefined => {
      if (j === dessinateur) return TU_DESSINES;
      if (etape === "choix") return PAS_COMMENCE;
      if (etape !== "dessin") return undefined;
      if (trouvailles.has(j.id)) return DEJA_TROUVE;
      const { verdict, montrable } = juger(texte, mot as MotTrait);
      const reponse = { id: ++numeroEssai, mot: texte.trim().replace(/\s+/g, " ") };
      mesEssais.set(j.id, { ...reponse, verdict });
      if (verdict === "juste") {
        const ms = maintenant() - debutA;
        const gain = Math.round(GAIN_MIN + (GAIN_MAX - GAIN_MIN) * Math.max(0, 1 - ms / dureeMs));
        trouvailles.set(j.id, { rang: trouvailles.size + 1, gain, ms });
        if (dessinateur) afficherTelephone(dessinateur);
      } else if (montrable) essais = [...essais, { ...reponse, joueurId: j.id }].slice(-ESSAIS_MONTRES);
      afficherTelephone(j);
      if (verdict === "juste" || montrable) rafraichirTele();
      verifierTrouve();
      return undefined;
    };

    const accuser = (): void => {
      minuteurAccuse ??= ctx.horloge.apres(ACCUSE_MS, () => {
        minuteurAccuse = null;
        afficherTelephone(dessinateur as Joueur);
        if (maintenant() - dessinRecuA < ACCUSE_FRAIS_MS) accuser();
      });
    };
    const toucherFeuille = (changer: () => "change" | "rien" | "use" | boolean): string | undefined => {
      const effet = changer();
      // Même sans effet : une portion qui attend derrière un trou est justement celle à signaler.
      dessinRecuA = maintenant();
      accuser();
      if (effet === "rien" || effet === false) return undefined;
      const premier = !commence && feuille.lire().length > 0;
      if (premier) commence = true;
      rafraichirTele();
      // La feuille n’est plus blanche : tout le monde le sait tout de suite. Ensuite, le dessin suit au rythme de DEVINE_MS.
      if (premier) joueurs.forEach(afficherTelephone);
      else rafraichirDevines();
      return effet === "use" ? USE : undefined;
    };

    return {
      demarrerIntro() {
        const vue = { etape: "intro" as const, regle: ctx.dejaJoue ? RAPPEL : REGLE };
        ctx.tele.afficher(vue satisfies VueTeleTrait);
        for (const { id } of joueurs) ctx.telephone(id).afficher(vue satisfies VueTelephoneTrait);
      },

      demarrerJeu() {
        finUtileA = (ctx.finJeuA() ?? maintenant() + DUREE_JEU_MAX_S * 1000) - D.marge;
        file = [...ordre];
        prochain();
      },

      recevoir(id, message) {
        const j = parId.get(id);
        if (!j) return undefined;
        if (typeof message !== "object" || message === null) return INVALIDE;
        const { tour, choix, trait, annuler, effacer, mot: texte } = message as Record<"tour" | "choix" | "trait" | "annuler" | "effacer" | "mot", unknown>;
        if (!estNumero(tour) || tour > infos.tour) return INVALIDE;
        const enRetard = tour < infos.tour;
        if (typeof texte === "string") {
          if (texte.length > TRAIT_MOT_MAX || !/^[A-Z -]*[A-Z][A-Z -]*$/.test(texte)) return INVALIDE;
          return enRetard ? undefined : repondre(j, texte);
        }
        if (choix !== undefined) {
          if (!estNumero(choix) || choix > 2) return INVALIDE;
          if (enRetard) return undefined;
          if (j !== dessinateur) return PAS_TON_CHOIX;
          if (etape === "choix") choisir(choix);
          return undefined;
        }
        if (trait === undefined ? !estNumero(annuler ?? effacer) : !estPortion(trait)) return INVALIDE;
        // Parti d’un téléphone juste avant la fin du dessin : trop tard, rien à dire.
        if (enRetard) return undefined;
        if (j !== dessinateur) return PAS_TON_DESSIN;
        if (etape !== "dessin") return undefined;
        if (estPortion(trait)) return toucherFeuille(() => feuille.ajouter(trait));
        return toucherFeuille(() => (estNumero(annuler) ? feuille.annuler(annuler) : feuille.effacer(effacer as number)));
      },

      joueurDeconnecte(id) {
        if (etape === "intro" || etape === "fini") return;
        if (ctx.presents().size === 0) return finir();
        if (dessinateur?.id !== id) {
          if (etape === "dessin") afficherTelephone(dessinateur as Joueur);
          return verifierTrouve();
        }
        if (etape === "choix" || etape === "dessin") minuteurAbsent ??= ctx.horloge.apres(D.absent, annulerDessin);
      },

      joueurReconnecte(id) {
        const j = parId.get(id);
        if (!j || etape === "intro" || etape === "fini") return;
        if (j === dessinateur) {
          minuteurAbsent?.annuler();
          minuteurAbsent = null;
        } else if (etape === "dessin") afficherTelephone(dessinateur as Joueur);
        afficherTelephone(j);
      },

      bonneReponse: () => (etape === "dessin" ? mot?.formes[0] : undefined),

      terminer(): ResultatMiniJeu {
        // Fin imposée au milieu d’un dessin : ce qui est trouvé compte.
        if (etape === "dessin") regler();
        arreter();
        etape = "fini";
        classement = classer();
        issue = issueDuClassement(new Map(joueurs.map((j) => [j.id, j.points])), joueurs.length, { regle: DEPARTAGE, personne: PERSONNE });
        const meilleur = mieuxDevine();
        const auteur = (id: IdJoueur | undefined) => ctx.joueurs.find((j) => j.id === id);
        return {
          classement,
          stats: Object.fromEntries(joueurs.map((j) => [j.id, { points: j.points, trouves: j.trouves }])),
          faitsMarquants: meilleur ? [`Le dessin le mieux deviné est de ${auteur(meilleur.dessinateurId)?.pseudo}\u00a0: ${meilleur.mot}`] : [],
          souvenirs: dessins.map(({ dessinateurId, mot: titre, traits, trouves }): Souvenir => {
            const donnees: DonneesDessin = { mot: titre, traits, trouves };
            return { genre: "dessin", titre, auteur: { pseudo: auteur(dessinateurId)?.pseudo ?? "", couleur: (auteur(dessinateurId)?.couleur ?? "") as Souvenir["auteur"]["couleur"] }, donnees };
          }),
        };
      },

      demarrerResultats() {
        const meilleur = mieuxDevine();
        const vueTele: VueTeleTrait = {
          etape: "resultats",
          classement: classement.map((id) => ({ joueurId: id, points: joueur(id).points, trouves: joueur(id).trouves })),
          meilleur: meilleur && { dessinateurId: meilleur.dessinateurId, mot: meilleur.mot, traits: meilleur.traits },
          issue,
        };
        ctx.tele.afficher(vueTele);
        classement.forEach((id, i) => {
          const vue: VueTelephoneTrait = { etape: "resultats", rang: i + 1, points: joueur(id).points, issue };
          ctx.telephone(id).afficher(vue);
        });
      },

      detruire() {
        arreter();
        etape = "fini";
      },
    };
  },

  messages: (() => {
    const tour = S.entier(1, 99_999);
    const numero = S.entier(0, Number.MAX_SAFE_INTEGER);
    const trait = S.objet({
      id: numero,
      couleur: S.entier(0, TRAIT_COULEURS - 1),
      taille: S.entier(0, TRAIT_TAILLES.length - 1),
      points: S.chaine(3 * TRAIT_POINTS_PAR_MESSAGE, 3),
      depuis: S.entier(0, TRAIT_POINTS_MAX - 1),
    });
    return S.ou(S.objet({ tour, choix: S.entier(0, 2) }), S.objet({ tour, trait }), S.objet({ tour, annuler: numero }), S.objet({ tour, effacer: numero }), S.objet({ tour, mot: S.chaine(TRAIT_MOT_MAX, 1) }));
  })(),

  bot: botTraitPourTrait,
};
