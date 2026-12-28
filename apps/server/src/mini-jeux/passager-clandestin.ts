// Mini-jeu « Passager clandestin » : tout l’équipage a le même mot, sauf le passager clandestin, qui n’en a pas. Chaque
// manche, chacun donne un indice d’un mot, puis tout le monde vote. Démasqué, le passager peut encore deviner le mot.
// Règle : docs/superpowers/specs/2026-12-19-passager-clandestin-design.md (sections 1 bis et 1 ter).
//
// Le contrat v1 veut 5 minutes de jeu : on enchaîne des « traversées » (un mot, un passager, trois manches au plus)
// jusqu’à la dernière manche, décidée au début de chaque manche par ./manches.ts. Cette dernière manche clôt sa traversée,
// qui compte double. Chaque étape est bornée par ctx.finJeuA() en gardant la place des étapes qui peuvent suivre : la
// partie finit d’elle-même avant que le moteur la coupe, même quand personne ne répond (essais « temps »).
import {
  ID_PASSAGER_CLANDESTIN,
  type ElimineTraversee,
  type EnTetePassager,
  type IndicesJoueur,
  type IssueMiniJeu,
  type MessagePassagerClandestin,
  type RolePassager,
  type RoleTelephone,
  type VueTelePassagerClandestin,
  type VueTelephonePassagerClandestin,
} from "@blink/shared";
import { issueDuClassement } from "./classement.js";
import type { BotMiniJeu, ContexteMiniJeu, IdJoueur, InstanceMiniJeu, MinuteurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { estDerniereManche, type DureesDeManche } from "./manches.js";
import { MOTS, THEMES, VAGUES } from "./passager-clandestin-mots.js";
import { depouiller, normaliser, validerIndice, validerProposition } from "./passager-clandestin-regles.js";
import { S } from "./schema.js";

const REGLE = "Tous ont le même mot, sauf le passager clandestin\u00a0: un indice chacun, puis votez pour le démasquer.";
const RAPPEL = "Un indice d’un mot, puis votez\u00a0: démasquez le passager sans mot.";
const DEPARTAGE = "À égalité\u00a0: le plus de votes contre le vrai passager, puis un tirage au sort.";
const PERSONNE = "Personne n’a marqué\u00a0: rangs tirés au sort.";
const TROP_TARD = "Trop tard, la partie a avancé.";
const INVALIDE = "Message invalide.";
const DESCENDU = "Tu es descendu de la navette\u00a0: regarde la télé.";

/** Durées des étapes (ms) : la valeur normale, et le plancher quand la fin du jeu approche. */
const D = {
  indices: 20_000,
  indicesMin: 8_000,
  vote: 20_000,
  voteMin: 8_000,
  /** Second vote entre ex æquo : 60 s au plus, il finit dès que tout le monde a voté (décision de Titouan). */
  revote: 60_000,
  revoteMin: 8_000,
  revelation: 3_000,
  chance: 15_000,
  chanceMin: 8_000,
  bilan: 5_000,
  /** Tout le monde a voté : la télé finit quand même de dévoiler les indices, un toutes les 0,8 s. */
  vueBase: 1_000,
  vueParIndice: 800,
  apresVote: 1_000,
  /** Tout le monde a donné son indice : un court instant, le temps de voir le sien parti, avant le vote. */
  apresIndices: 600,
  marge: 1_000,
} as const;

/** Ce qui peut encore suivre chaque étape dans la même manche, au plus court : on lui garde cette place. */
const RESTE = {
  indices: D.voteMin + D.revoteMin + D.revelation + D.chanceMin + D.bilan,
  vote: D.revoteMin + D.revelation + D.chanceMin + D.bilan,
  revote: D.revelation + D.chanceMin + D.bilan,
  chance: D.bilan,
} as const;
/** La plus longue manche quand tout est compressé au plancher : indices, vote, second vote, révélation, chance, bilan. */
const MANCHE_PLANCHER = D.indicesMin + RESTE.indices;

const DUREES: DureesDeManche = {
  mancheMaxMs: MANCHE_PLANCHER + D.marge,
  // Tout le monde répond aussitôt, trois joueurs à bord : la télé dévoile trois indices, révèle, puis le bilan.
  finaleMinMs: D.vueBase + 3 * D.vueParIndice + D.revelation + D.bilan,
  finaleMaxMs: MANCHE_PLANCHER,
};
/** dureeJeuPour(DUREES) donne 370 s : le plafond de 390 s laisse les étapes de la fin moins compressées. */
const DUREE_JEU_S = 390;

/** Points d’une traversée : le passager qui gagne, et chaque membre de l’équipage quand l’équipage gagne. Doublés à la dernière. */
const POINTS_PASSAGER = 3;
const POINTS_EQUIPAGE = 1;

type Etape = "attente" | "indices" | "vote" | "revote" | "revelation" | "chance" | "bilan" | "fini";

// ─── Bot ──────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Un indice du thème du mot, jamais le mot lui-même. */
function indiceDuTheme(mot: string, tirer: (liste: readonly string[]) => string): string {
  const theme = THEMES.find((t) => t.mots.includes(mot));
  const possibles = (theme?.indices ?? VAGUES).filter((i) => normaliser(i) !== normaliser(mot));
  return tirer(possibles.length > 0 ? possibles : VAGUES);
}

/**
 * L’équipage donne un indice de son thème ; le passager, un mot vague. Au vote, un bot de l’équipage désigne le vrai
 * passager (la bonne réponse) une fois sur trois s’il est faible, neuf fois sur dix s’il est fort ; sinon un joueur au
 * hasard. Démasqué, le passager bot sèche une fois sur sept, trouve le mot de 5 à 25 % du temps, sinon propose un autre
 * mot de la liste. Réglé pour qu’un joueur parfait gagne 95 % des parties à quatre (critère « bots-credibles »).
 */
const bot: BotMiniJeu<VueTelephonePassagerClandestin, MessagePassagerClandestin, string> = {
  question(vue) {
    if (vue.etape === "indices") return vue.enJeu && vue.monIndice === null ? `indice-${vue.numero}` : null;
    if (vue.etape === "vote") return vue.enJeu && vue.monVote === null && vue.candidats.length > 0 ? `vote-${vue.numero}-${vue.second ? 2 : 1}` : null;
    if (vue.etape === "chance") return vue.moi && vue.maProposition === null ? `chance-${vue.numero}` : null;
    return null;
  },
  repondre({ vue, reponse, niveau, alea, maintenant }) {
    // Jamais après la fin de l’étape : elle peut être compressée en fin de partie.
    const delai = (min: number, max: number): number => (vue.etape === "intro" || vue.etape === "resultats" || !("finA" in vue) ? min : Math.max(1_000, Math.min(alea.entier(min, max), vue.finA - maintenant - alea.entier(300, 1_500))));
    if (vue.etape === "indices") {
      const indice = vue.mot !== null ? indiceDuTheme(vue.mot, (l) => alea.choisir(l)) : alea.choisir(vue.idees.length > 0 ? vue.idees : VAGUES);
      return [{ apresMs: delai(3_000, 12_000), message: { numero: vue.numero, indice } }];
    }
    if (vue.etape === "vote") {
      const ids = vue.candidats.map((c) => c.joueurId);
      const vise = vue.role === "equipage" && reponse !== undefined && ids.includes(reponse) && alea.suivant() < 0.35 + 0.55 * niveau;
      return [{ apresMs: vue.second ? delai(2_000, 9_000) : delai(3_000, 14_000), message: { numero: vue.numero, vote: vise ? (reponse as string) : alea.choisir(ids) } }];
    }
    if (vue.etape === "chance") {
      if (alea.suivant() < 0.15) return [];
      const trouve = reponse !== undefined && alea.suivant() < 0.05 + 0.2 * niveau;
      return [{ apresMs: delai(3_000, 11_000), message: { numero: vue.numero, devine: trouve ? (reponse as string) : alea.choisir(MOTS) } }];
    }
    return [];
  },
};

// ─── Module ───────────────────────────────────────────────────────────────────────────────────────────────────────
export const passagerClandestin: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    absent: "dernier",
    id: ID_PASSAGER_CLANDESTIN,
    nom: { fr: "Passager clandestin" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 8,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: DEPARTAGE },
    besoins: ["saisieTexte"],
    contenuRenouvelable: true,
    sourceContenu: "contenu/mot-de-travers.json",
    etiquettes: ["deduction", "bluff"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    const ids = ctx.joueurs.map((j) => j.id);
    const pseudos = new Map(ctx.joueurs.map((j) => [j.id, j.pseudo]));
    const nom = (id: IdJoueur): string => pseudos.get(id) ?? "Le passager";
    const maintenant = (): number => ctx.horloge.maintenant();
    const melanger = <T,>(liste: readonly T[]): T[] => {
      const copie = [...liste];
      for (let i = copie.length - 1; i > 0; i--) {
        const k = ctx.alea.entier(0, i);
        [copie[i], copie[k]] = [copie[k] as T, copie[i] as T];
      }
      return copie;
    };

    const scores = new Map(ids.map((id) => [id, 0]));
    const votesJustes = new Map(ids.map((id) => [id, 0]));
    const victoiresPassager = new Map(ids.map((id) => [id, 0]));
    let pioche = melanger(MOTS);
    /** Passagers à venir : personne ne l’est deux fois avant que tous l’aient été. */
    let file: IdJoueur[] = [];

    let etape: Etape = "attente";
    let numero = 0;
    let traversee = 0;
    let manche = 0;
    let derniere = false;
    let doublee = false;
    let mot = "";
    let passager: IdJoueur = ids[0] as IdJoueur;
    let idees: string[] = [];
    let enJeu: IdJoueur[] = [];
    let elimines: ElimineTraversee[] = [];
    /** Indices de la traversée, manche par manche (null : rien envoyé). */
    let historique = new Map<IdJoueur, (string | null)[]>();
    let indices = new Map<IdJoueur, string>();
    /** Ordre dans lequel la télé dévoile les indices de la manche. */
    let ordre: IdJoueur[] = [];
    let votes = new Map<IdJoueur, IdJoueur>();
    let candidats: IdJoueur[] = [];
    let voix: { joueurId: IdJoueur; voix: number }[] = [];
    let elimine: ElimineTraversee | null = null;
    let egalite = false;
    let proposition: string | null = null;
    let gagnant: RolePassager = "passager";
    let raison = "";
    /** Qui a joué pendant la traversée : un absent ne marque pas. */
    let participants = new Set<IdJoueur>();
    let gains = new Map<IdJoueur, number>();
    let finA = 0;
    let debutEtape = 0;
    let minuteur: MinuteurMiniJeu | null = null;
    let classement: IdJoueur[] = ids;
    let issue: IssueMiniJeu = { gagnant: false, departage: PERSONNE };

    // ─── Temps ────────────────────────────────────────────────────────────────────────────────────────────────────
    const programmer = (ms: number, suite: () => void): void => {
      minuteur?.annuler();
      minuteur = ctx.horloge.apres(ms, suite);
    };
    /**
     * Une étape d’attente : sa durée normale, sauf s’il faut garder la place de ce qui peut suivre avant ctx.finJeuA() (le
     * reste de la manche au plancher, plus une manche entière si celle-ci n’est pas la dernière). Jamais sous le plancher.
     */
    const poser = (normale: number, plancher: number, resteApres: number, suite: () => void): void => {
      const t = maintenant();
      const fin = ctx.finJeuA() ?? t + normale;
      const libre = fin - t - resteApres - (derniere ? 0 : MANCHE_PLANCHER) - D.marge;
      const duree = Math.max(plancher, Math.min(normale, libre));
      debutEtape = t;
      finA = Math.min(t + duree, fin);
      programmer(duree, suite);
    };
    const fixe = (ms: number, suite: () => void): void => {
      debutEtape = maintenant();
      finA = debutEtape + ms;
      programmer(ms, suite);
    };
    /** Joueurs à bord dont on peut attendre un message. */
    const attendus = (): IdJoueur[] => {
      const presents = ctx.presents();
      return enJeu.filter((id) => presents.has(id));
    };

    // ─── Vues ─────────────────────────────────────────────────────────────────────────────────────────────────────
    const enTete = (): EnTetePassager => ({ numero, traversee, manche, derniere });
    const roleDe = (id: IdJoueur): RoleTelephone => ({ role: id === passager ? "passager" : "equipage", mot: id === passager ? null : mot, enJeu: enJeu.includes(id) });
    const indicesDe = (liste: readonly IdJoueur[]): IndicesJoueur[] => liste.map((id) => ({ joueurId: id, indices: historique.get(id) ?? [] }));
    const dureeMs = (): number => finA - debutEtape;

    const vueTele = (): VueTelePassagerClandestin => {
      const e = enTete();
      if (etape === "indices") return { ...e, etape, finA, dureeMs: dureeMs(), enJeu: indicesDe(enJeu), elimines, ontEnvoye: enJeu.filter((id) => indices.has(id)) };
      if (etape === "vote" || etape === "revote") {
        return { ...e, etape: "vote", finA, dureeMs: dureeMs(), second: etape === "revote", enJeu: indicesDe(ordre.filter((id) => enJeu.includes(id))), candidats, elimines, ontVote: enJeu.filter((id) => votes.has(id)) };
      }
      if (etape === "revelation") return { ...e, etape, voix, elimine, egalite };
      if (etape === "chance") return { ...e, etape, finA, dureeMs: dureeMs(), passager };
      const points = [...ids].sort((a, b) => (scores.get(b) ?? 0) - (scores.get(a) ?? 0)).map((id) => ({ joueurId: id, gain: gains.get(id) ?? 0, total: scores.get(id) ?? 0 }));
      return { ...e, etape: "bilan", mot, passager, gagnant, raison, proposition, points };
    };

    const vueTelephone = (id: IdJoueur): VueTelephonePassagerClandestin => {
      const e = { ...enTete(), ...roleDe(id) };
      if (etape === "indices") return { ...e, etape, finA, dureeMs: dureeMs(), monIndice: indices.get(id) ?? null, idees: id === passager ? idees : [] };
      if (etape === "vote" || etape === "revote") {
        const liste = (etape === "revote" ? candidats : ordre.filter((x) => enJeu.includes(x))).filter((x) => x !== id);
        return {
          ...e,
          etape: "vote",
          finA,
          dureeMs: dureeMs(),
          second: etape === "revote",
          candidats: e.enJeu ? liste.map((x) => ({ joueurId: x, indice: historique.get(x)?.at(-1) ?? null })) : [],
          monVote: votes.get(id) ?? null,
        };
      }
      if (etape === "revelation") return { ...e, etape, elimine, egalite };
      if (etape === "chance") return { ...e, etape, finA, dureeMs: dureeMs(), passager, moi: id === passager, maProposition: id === passager ? proposition : null };
      return { ...e, etape: "bilan", motSecret: mot, gagnant, raison, gain: gains.get(id) ?? 0, total: scores.get(id) ?? 0 };
    };

    const afficherTele = (): void => ctx.tele.afficher(vueTele());
    const afficherTelephone = (id: IdJoueur): void => ctx.telephone(id).afficher(vueTelephone(id));
    const afficherTout = (): void => {
      afficherTele();
      for (const id of ids) afficherTelephone(id);
    };

    // ─── Déroulé ──────────────────────────────────────────────────────────────────────────────────────────────────
    const finir = (): void => {
      if (etape === "fini") return;
      etape = "fini";
      minuteur?.annuler();
      ctx.signaler.jeuTermine();
    };

    const tirerPassager = (): IdJoueur => {
      const presents = ctx.presents();
      let i = file.findIndex((id) => presents.has(id));
      if (i < 0) {
        file = melanger(ids);
        if (file.length > 1 && file[0] === passager) file.push(file.shift() as IdJoueur);
        i = Math.max(0, file.findIndex((id) => presents.has(id)));
      }
      return file.splice(i, 1)[0] as IdJoueur;
    };

    const nouvelleTraversee = (): void => {
      if (ctx.presents().size === 0) return finir();
      traversee++;
      passager = tirerPassager();
      if (pioche.length === 0) pioche = melanger(MOTS);
      mot = pioche.pop() as string;
      idees = melanger(VAGUES).slice(0, 3);
      enJeu = [...ids];
      elimines = [];
      historique = new Map(ids.map((id) => [id, []]));
      participants = new Set();
      manche = 0;
      doublee = false;
      nouvelleManche();
    };

    const nouvelleManche = (): void => {
      manche++;
      numero++;
      derniere = estDerniereManche(ctx, DUREES);
      if (derniere) doublee = true;
      indices = new Map();
      votes = new Map();
      ordre = melanger(enJeu);
      etape = "indices";
      poser(D.indices, D.indicesMin, RESTE.indices, fermerIndices);
      afficherTout();
      verifierIndices();
    };

    const verifierIndices = (): void => {
      if (etape !== "indices" || !attendus().every((id) => indices.has(id))) return;
      const fin = maintenant() + D.apresIndices;
      if (fin >= finA) return;
      finA = fin;
      programmer(D.apresIndices, fermerIndices);
    };

    const fermerIndices = (): void => {
      if (etape !== "indices") return;
      for (const id of enJeu) historique.get(id)?.push(indices.get(id) ?? null);
      ouvrirVote(enJeu);
    };

    const ouvrirVote = (parmi: IdJoueur[]): void => {
      const second = etape === "vote";
      etape = second ? "revote" : "vote";
      candidats = parmi;
      votes = new Map();
      if (second) poser(D.revote, D.revoteMin, RESTE.revote, fermerVote);
      else poser(D.vote, D.voteMin, RESTE.vote, fermerVote);
      afficherTout();
      verifierVote();
    };

    /** Tout le monde a voté : on avance, après le dévoilement des indices à la télé pour le premier vote. */
    const verifierVote = (): void => {
      if ((etape !== "vote" && etape !== "revote") || !attendus().every((id) => votes.has(id))) return;
      const t = maintenant();
      const fin = etape === "vote" ? Math.max(t + D.apresVote, debutEtape + D.vueBase + D.vueParIndice * enJeu.length) : t + D.apresVote;
      if (fin >= finA) return;
      finA = fin;
      programmer(fin - t, fermerVote);
      afficherTout();
    };

    const fermerVote = (): void => {
      if (etape !== "vote" && etape !== "revote") return;
      const d = depouiller(votes);
      for (const [votant, cible] of votes) if (cible === passager) votesJustes.set(votant, (votesJustes.get(votant) ?? 0) + 1);
      if (etape === "vote" && d.elimine === null && d.tetes.length >= 2) return ouvrirVote(ids.filter((id) => d.tetes.includes(id)));
      voix = enJeu.map((id) => ({ joueurId: id, voix: d.voix.get(id) ?? 0 })).sort((a, b) => b.voix - a.voix);
      egalite = d.tetes.length >= 2;
      elimine = d.elimine === null ? null : { joueurId: d.elimine, role: d.elimine === passager ? "passager" : "equipage" };
      if (elimine) {
        enJeu = enJeu.filter((id) => id !== elimine?.joueurId);
        elimines = [...elimines, elimine];
      }
      etape = "revelation";
      fixe(D.revelation, apresRevelation);
      afficherTout();
    };

    const apresRevelation = (): void => {
      if (ctx.presents().size === 0) return finir();
      const n = nom(passager);
      if (elimine?.role === "passager") {
        if (ctx.presents().has(passager)) return ouvrirChance();
        return conclure("equipage", `${n} est démasqué et ne tente pas sa chance\u00a0: l’équipage gagne.`);
      }
      if (enJeu.length <= 2) return conclure("passager", `Plus que deux à bord\u00a0: ${n}, le passager, gagne la traversée.`);
      if (manche >= 3) return conclure("passager", `${n} a tenu trois manches sans être démasqué\u00a0: le passager gagne.`);
      if (derniere) return conclure("passager", `${n} n’a pas été démasqué à la dernière manche\u00a0: le passager gagne.`);
      nouvelleManche();
    };

    const ouvrirChance = (): void => {
      etape = "chance";
      proposition = null;
      poser(D.chance, D.chanceMin, RESTE.chance, fermerChance);
      afficherTout();
    };

    const fermerChance = (): void => {
      if (etape !== "chance") return;
      const n = nom(passager);
      if (proposition !== null && normaliser(proposition) === normaliser(mot)) return conclure("passager", `${n} est démasqué mais devine le mot\u00a0: le passager gagne.`);
      conclure("equipage", proposition === null ? `${n} est démasqué et ne trouve pas le mot\u00a0: l’équipage gagne.` : `${n} est démasqué et se trompe de mot\u00a0: l’équipage gagne.`);
    };

    const conclure = (qui: RolePassager, pourquoi: string): void => {
      gagnant = qui;
      raison = pourquoi;
      const facteur = doublee ? 2 : 1;
      gains = new Map(ids.map((id) => [id, 0]));
      if (qui === "passager") {
        victoiresPassager.set(passager, (victoiresPassager.get(passager) ?? 0) + 1);
        if (participants.has(passager)) gains.set(passager, POINTS_PASSAGER * facteur);
      } else {
        for (const id of ids) if (id !== passager && participants.has(id)) gains.set(id, POINTS_EQUIPAGE * facteur);
      }
      for (const [id, g] of gains) scores.set(id, (scores.get(id) ?? 0) + g);
      etape = "bilan";
      fixe(D.bilan, derniere ? finir : nouvelleTraversee);
      afficherTout();
    };

    // ─── Messages ─────────────────────────────────────────────────────────────────────────────────────────────────
    const donnerIndice = (id: IdJoueur, saisie: unknown): string | undefined => {
      if (etape !== "indices") return "Le temps des indices est fini.";
      if (!enJeu.includes(id)) return DESCENDU;
      if (indices.has(id)) return "Tu as déjà donné ton indice.";
      const v = validerIndice(saisie, id === passager ? null : mot);
      if ("erreur" in v) return v.erreur;
      indices.set(id, v.mot);
      participants.add(id);
      afficherTelephone(id);
      afficherTele();
      verifierIndices();
      return undefined;
    };

    const voter = (id: IdJoueur, cible: unknown): string | undefined => {
      if (etape === "indices") return "Le vote n’a pas commencé.";
      if (etape !== "vote" && etape !== "revote") return "Le vote est fini.";
      if (!enJeu.includes(id)) return DESCENDU;
      if (typeof cible !== "string" || cible === id || !candidats.includes(cible)) return etape === "revote" ? "Vote pour l’un des ex æquo, pas pour toi." : "Vote pour un autre joueur encore à bord.";
      const avant = votes.get(id);
      if (avant === cible) return "C’est déjà ton vote.";
      votes.set(id, cible);
      participants.add(id);
      afficherTelephone(id);
      // La télé dit qui a voté, jamais pour qui ni qui a changé d’avis.
      if (avant === undefined) afficherTele();
      verifierVote();
      return undefined;
    };

    const deviner = (id: IdJoueur, saisie: unknown): string | undefined => {
      if (etape !== "chance") return "Pas de dernière chance en cours.";
      if (id !== passager) return "Seul le passager clandestin devine le mot.";
      if (proposition !== null) return "Tu as déjà tenté ta chance.";
      const v = validerProposition(saisie);
      if ("erreur" in v) return v.erreur;
      proposition = v.mot;
      participants.add(id);
      fermerChance();
      return undefined;
    };

    return {
      demarrerIntro() {
        const regle = ctx.dejaJoue ? RAPPEL : REGLE;
        ctx.tele.afficher({ etape: "intro", regle, rappel: ctx.dejaJoue } satisfies VueTelePassagerClandestin);
        for (const id of ids) ctx.telephone(id).afficher({ etape: "intro", regle } satisfies VueTelephonePassagerClandestin);
      },

      demarrerJeu() {
        nouvelleTraversee();
      },

      recevoir(id, message) {
        if (!ids.includes(id)) return undefined;
        if (etape === "attente") return "Attends, la traversée commence.";
        if (etape === "fini") return TROP_TARD;
        if (typeof message !== "object" || message === null || Array.isArray(message)) return INVALIDE;
        const m = message as Record<string, unknown>;
        const champs = ["indice", "vote", "devine"].filter((k) => Object.hasOwn(m, k));
        if (typeof m["numero"] !== "number" || champs.length !== 1) return INVALIDE;
        if (m["numero"] !== numero) return TROP_TARD;
        if (champs[0] === "indice") return donnerIndice(id, m["indice"]);
        if (champs[0] === "vote") return voter(id, m["vote"]);
        return deviner(id, m["devine"]);
      },

      joueurDeconnecte() {
        if (etape === "attente" || etape === "fini") return;
        if (ctx.presents().size === 0) return finir();
        if (etape === "indices") verifierIndices();
        else if (etape === "vote" || etape === "revote") verifierVote();
        else if (etape === "chance" && !ctx.presents().has(passager)) fermerChance();
      },

      joueurReconnecte(id) {
        if (etape === "attente" || etape === "fini" || !ids.includes(id)) return;
        afficherTelephone(id);
        afficherTele();
      },

      // Au vote : le vrai passager. À la dernière chance : le mot. Jamais d’après ce que les joueurs ont envoyé.
      bonneReponse: () => (etape === "vote" || etape === "revote" ? passager : etape === "chance" ? mot : undefined),

      terminer(): ResultatMiniJeu {
        etape = "fini";
        minuteur?.annuler();
        // Une traversée coupée avant son bilan ne rapporte rien.
        classement = ctx.classer(scores, (a, b) => (votesJustes.get(b) ?? 0) - (votesJustes.get(a) ?? 0));
        issue = issueDuClassement(scores, ids.length, { regle: DEPARTAGE, personne: PERSONNE });
        const meilleur = [...ids].sort((a, b) => (victoiresPassager.get(b) ?? 0) - (victoiresPassager.get(a) ?? 0))[0] as IdJoueur;
        return {
          classement,
          stats: Object.fromEntries(ids.map((id) => [id, { score: scores.get(id) ?? 0, votesJustes: votesJustes.get(id) ?? 0, victoiresPassager: victoiresPassager.get(id) ?? 0 }])),
          faitsMarquants: [
            `${traversee} traversée${traversee > 1 ? "s" : ""} jouée${traversee > 1 ? "s" : ""}.`,
            ...((victoiresPassager.get(meilleur) ?? 0) > 1 ? [`${nom(meilleur)} a gagné ${victoiresPassager.get(meilleur)} traversées en passager clandestin.`] : []),
          ],
        };
      },

      demarrerResultats() {
        const lignes = classement.map((id) => ({ joueurId: id, score: scores.get(id) ?? 0 }));
        ctx.tele.afficher({ etape: "resultats", classement: lignes, issue } satisfies VueTelePassagerClandestin);
        lignes.forEach(({ joueurId, score }, i) => ctx.telephone(joueurId).afficher({ etape: "resultats", rang: i + 1, score, issue } satisfies VueTelephonePassagerClandestin));
      },

      detruire() {
        etape = "fini";
        minuteur?.annuler();
      },
    };
  },

  messages: S.ou(
    S.objet({ numero: S.entier(1, 9_999), indice: S.chaine(60) }),
    S.objet({ numero: S.entier(1, 9_999), vote: S.chaine(40) }),
    S.objet({ numero: S.entier(1, 9_999), devine: S.chaine(60) }),
  ),

  bot,
};
