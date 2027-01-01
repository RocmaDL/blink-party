// Mini-jeu « Blind test » (fiche Q5, catalogue-mini-jeux/02-familles/04-quiz-et-culture.md).
// Règle (docs/superpowers/specs/2026-12-28-retours-soiree.md, §10.5) : douze extraits, une catégorie différente à chaque fois,
// annoncée avant la musique. Chacun écrit ce qu’il reconnaît dans un seul champ : le serveur y cherche le titre et l’artiste
// (blind-test-reponse.ts). Chaque moitié trouvée se coche et reste acquise. Quand l’extrait vient d’un écran (film, série,
// dessin animé…), c’est l’œuvre qu’on devine ; l’interprète ou le titre de la chanson ne sont qu’un petit bonus.
// Un extrait : annonce de la catégorie, musique avec trois indices étiquetés, révélation. Il s’arrête dès que tous les présents
// ont tout trouvé, ou quand plus personne n’écrit après le dernier indice : on ne s’attarde pas sur un morceau que la table ne
// connaît pas, et celui qui tape repousse la fin. Classement provisoire à mi-partie.
// Morceaux : blind-test-catalogues/ (aucune connexion ici) ; choix : blind-test-tirage.ts ; bot : blind-test-bot.ts.
// Les types des vues et des messages sont dans @blink/shared (mini-jeux/blind-test.ts).
import {
  BLIND_TEST_TEXTE_MAX,
  dureeVoixMs,
  ID_BLIND_TEST,
  type CaseBlindTest,
  type CategorieBlindTest,
  type IndiceBlindTest,
  type IssueMiniJeu,
  type MessageBlindTest,
  type MoitieBlindTest,
  type PasBlindTest,
  type TourBlindTest,
  type TrouveBlindTest,
  type VueTeleBlindTest,
  type VueTelephoneBlindTest,
} from "@blink/shared";
import { botBlindTest, type ReponseBlindTest } from "./blind-test-bot.js";
import { CATEGORIES_BLIND_TEST, MORCEAUX_BLIND_TEST, type MorceauBlindTest } from "./blind-test-catalogues/index.js";
import { juger, nomsConnus } from "./blind-test-reponse.js";
import { tirerMorceaux } from "./blind-test-tirage.js";
import { issueDuClassement } from "./classement.js";
import type { ContexteMiniJeu, IdJoueur, InstanceMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { derniereManche, dureeJeuManches } from "./manches.js";
import { S } from "./schema.js";

const MANCHES = 12;
const ANNONCE_MS = 2_000;
/** Toute la durée d’un extrait d’Apple. */
export const ECOUTE_MS = 30_000;
/** Heure de chaque indice, à partir du début de la musique. */
export const INDICES_MS = [6_000, 12_000, 18_000] as const;
/** Quand plus personne n’écrit depuis ce temps, une fois tous les indices donnés, la réponse arrive. */
export const SILENCE_MS = 7_000;
/** Fin des réponses si personne n’écrit, et au plus tard tant que quelqu’un tape encore. */
export const REPONDRE_MIN_MS = INDICES_MS[2] + SILENCE_MS;
export const REPONDRE_MAX_MS = ECOUTE_MS + 2_000;
const REVELATION_MS = 5_000;
/** Personne n’a rien trouvé : le temps d’entendre et de lire la réponse, puis on enchaîne. */
const REVELATION_VIDE_MS = 4_000;
const CLASSEMENT_MS = 5_000;
/** Une voix finit toujours avant que la musique commence. */
const APRES_VOIX_MS = 300;
/** Sous ce temps restant, on ne commence plus d’extrait : il serait coupé avant la réponse. */
const EXTRAIT_MIN_MS = ANNONCE_MS + 15_000 + REVELATION_MS;
const DUREE_JEU_S = dureeJeuManches(MANCHES, ANNONCE_MS + REPONDRE_MAX_MS + REVELATION_MS + 1_000);

/** Points d’une moitié trouvée aussitôt ; la même, à la dernière seconde, vaut moitié moins. */
const POINTS = { chanson: { principal: 500, second: 500 }, ecran: { principal: 1_000, second: 200 } } as const;
/** Garde-fou contre un robot : aucun joueur n’écrit autant de réponses en 30 s. */
export const ESSAIS_MAX = 60;

const REGLE = "Écris le titre, l’artiste, ou les deux\u00A0: plus tu es rapide, plus ça rapporte.";
const RAPPEL = "Le titre, l’artiste, ou les deux, le plus vite possible.";
/** Une seule ligne à la télé, sous le classement : 80 caractères environ. */
const DEPARTAGE = "À égalité\u00A0: le plus de titres, puis d’artistes, puis le plus rapide, puis le sort.";
const PERSONNE = "Personne n’a rien trouvé\u00A0: rangs tirés au sort.";

const NOMS_CONNUS = nomsConnus(MORCEAUX_BLIND_TEST);

interface Trouvaille {
  points: number;
  /** Délai en ms depuis le début de la musique. */
  delai: number;
}

interface Reponse {
  trouve: Partial<Record<MoitieBlindTest, Trouvaille>>;
  essais: number;
  dernier: { texte: string; trouve: MoitieBlindTest[]; presque: MoitieBlindTest | null } | null;
}

interface Tour {
  morceau: MorceauBlindTest;
  /** Début de la musique, et fin des réponses : elle recule quand quelqu’un écrit encore. */
  debutA: number;
  finA: number;
  indicesDonnes: number;
  reponses: Map<IdJoueur, Reponse>;
}

/** Points d’une moitié trouvée après `delai` ms de musique. */
export function pointsMoitie(moitie: MoitieBlindTest, ecran: boolean, delai: number): number {
  const base = POINTS[ecran ? "ecran" : "chanson"][moitie];
  return Math.round(base * (0.5 + 0.5 * Math.max(0, 1 - delai / ECOUTE_MS)));
}

/** Un nom en lettres masquées, la première de chaque mot exceptée : « Indila » → « I _ _ _ _ _ ». */
export function masquer(texte: string): string {
  return sansParentheses(texte)
    .split(/[\s\u00A0]+/)
    .filter((mot) => /[\p{L}\p{N}]/u.test(mot))
    .map((mot) => {
      let premiere = true;
      const signes = [...mot].flatMap((c) => {
        if (!/[\p{L}\p{N}]/u.test(c)) return /[-’&]/.test(c) ? [c] : [];
        const montre = premiere;
        premiere = false;
        return [montre ? c.toUpperCase() : "_"];
      });
      return signes.join("\u00A0");
    })
    .join(" ");
}

const sansParentheses = (texte: string): string => texte.replace(/\s*\([^)]*\)/g, "").trim() || texte;

/** « 2 mots, commence par D ». */
export function decrire(texte: string): string {
  const mots = sansParentheses(texte).split(/[\s\u00A0]+/).filter((m) => /[\p{L}\p{N}]/u.test(m));
  const lettres = [...mots.join("")].filter((c) => /[\p{L}\p{N}]/u.test(c));
  const combien = mots.length === 1 ? `1\u00A0mot de ${lettres.length}\u00A0${lettres.length > 1 ? "lettres" : "lettre"}` : `${mots.length}\u00A0mots`;
  return `${combien}, commence par ${(lettres[0] ?? "").toUpperCase()}`;
}

/** Les trois indices d’un morceau, du plus vague au plus précis. Aucun n’écrit la réponse. */
export function indicesDe(m: MorceauBlindTest): IndiceBlindTest[] {
  const annee = { etiquette: "Année", texte: String(m.annee) };
  const genre = CATEGORIES_BLIND_TEST[m.categorie].genre;
  if (m.oeuvre !== undefined && genre) return [annee, { etiquette: genre, texte: decrire(m.oeuvre) }, { etiquette: genre, texte: masquer(m.oeuvre) }];
  return [annee, { etiquette: "Artiste", texte: masquer(m.artiste) }, { etiquette: "Titre", texte: decrire(m.titre) }];
}

export const blindTest: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    absent: "dernier",
    id: ID_BLIND_TEST,
    nom: { fr: "Blind test", en: "Blind Test" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 10,
    manches: MANCHES,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: DEPARTAGE },
    besoins: ["audioTele", "saisieTexte"],
    contenuRenouvelable: true,
    sourceContenu: "scripts/blind-test-listes, extraits Apple",
    etiquettes: ["musique", "quiz"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    const ids = ctx.joueurs.map((j) => j.id);
    const morceaux = tirerMorceaux(ctx);
    const manches = morceaux.length;
    const premierEcran = morceaux.findIndex((m) => m.oeuvre !== undefined);
    /** Extraits entamés, dans l’ordre. Une fin forcée par le moteur peut couper le dernier. */
    const tours: Tour[] = [];
    let etape: "attente" | "annonce" | "ecoute" | "revelation" | "classement" | "fini" = "attente";
    let finEtapeA = 0;
    let minuteurs: { annuler(): void }[] = [];
    let resultat: ResultatMiniJeu | null = null;
    let issue: IssueMiniJeu = { gagnant: false, departage: PERSONNE };

    const courant = (): Tour | undefined => tours.at(-1);
    const estEcran = (m: MorceauBlindTest): boolean => m.oeuvre !== undefined;
    const pointsDe = (r: Reponse | undefined): number => (r?.trouve.principal?.points ?? 0) + (r?.trouve.second?.points ?? 0);
    const scoreDe = (id: IdJoueur): number => tours.reduce((s, t) => s + pointsDe(t.reponses.get(id)), 0);
    const compte = (id: IdJoueur, quoi: MoitieBlindTest): number => tours.filter((t) => t.reponses.get(id)?.trouve[quoi]).length;
    const delaiDe = (id: IdJoueur): number => tours.reduce((s, t) => s + Object.values(t.reponses.get(id)?.trouve ?? {}).reduce((x, v) => x + v.delai, 0), 0);
    const trouveDe = (r: Reponse | undefined): TrouveBlindTest => ({ principal: r?.trouve.principal !== undefined, second: r?.trouve.second !== undefined });
    /** Plus rien d’essentiel à trouver : les deux moitiés d’une chanson, l’œuvre seule pour un écran. */
    const estComplet = (t: Tour, id: IdJoueur): boolean => {
      const trouve = trouveDe(t.reponses.get(id));
      return trouve.principal && (trouve.second || estEcran(t.morceau));
    };
    const classer = (): IdJoueur[] => {
      // Un joueur qui n’a jamais rien trouvé est absent de `scores` : classé derrière.
      const scores = new Map<IdJoueur, number>();
      for (const id of ids) if (scoreDe(id) > 0) scores.set(id, scoreDe(id));
      issue = issueDuClassement(scores, ids.length, { regle: DEPARTAGE, personne: PERSONNE });
      return ctx.classer(scores, (a, b) => compte(b, "principal") - compte(a, "principal") || compte(b, "second") - compte(a, "second") || delaiDe(a) - delaiDe(b)); // 0 : tirage au sort
    };

    // ---------- Vues ----------

    const categorieDe = (m: MorceauBlindTest): CategorieBlindTest => {
      const { nom, precision, demande } = CATEGORIES_BLIND_TEST[m.categorie];
      return { id: m.categorie, nom, precision, ecran: estEcran(m), demande };
    };
    const enTete = (t: Tour): TourBlindTest => ({ manche: tours.length, manches, categorie: categorieDe(t.morceau), entrainement: ctx.entrainement });
    const prochainExtrait = (): string | null => morceaux[tours.length]?.extrait ?? null;
    const reveleDe = (m: MorceauBlindTest) => ({ oeuvre: m.oeuvre ?? null, titre: m.titre, artiste: m.artiste, annee: m.annee });
    const presentsComplets = (t: Tour): { attendus: number; complets: number } => {
      const presents = ids.filter((id) => ctx.presents().has(id));
      return { attendus: presents.length, complets: presents.filter((id) => estComplet(t, id)).length };
    };

    const casesDe = (t: Tour, id: IdJoueur): CaseBlindTest[] => {
      const { morceau: m } = t;
      const trouve = t.reponses.get(id)?.trouve ?? {};
      const genre = CATEGORIES_BLIND_TEST[m.categorie].genre;
      const une = (cle: MoitieBlindTest, nom: string, bonus: boolean, texte: string): CaseBlindTest => ({ cle, nom, bonus, trouve: trouve[cle] ? texte : null, points: trouve[cle]?.points ?? 0 });
      return estEcran(m)
        ? [une("principal", genre ?? "Écran", false, m.oeuvre ?? ""), une("second", "Bonus\u00A0: chanson ou interprète", true, `${m.titre}, ${m.artiste}`)]
        : [une("principal", "Titre", false, m.titre), une("second", "Artiste", false, m.artiste)];
    };

    /** À l’entraînement, la règle s’affiche pas à pas ; `qui` : les joueurs dont on suit les progrès. */
    const pasDe = (t: Tour, qui: readonly IdJoueur[]): PasBlindTest[] => {
      if (!ctx.entrainement) return [];
      const reponses = qui.map((id) => t.reponses.get(id));
      return [
        { texte: "Écoute l’extrait à la télé.", fait: reponses.some((r) => (r?.essais ?? 0) > 0) },
        { texte: "Écris le titre, l’artiste, ou les deux.", fait: reponses.some((r) => pointsDe(r) > 0) },
        { texte: "Une case se coche\u00A0? Cherche l’autre.", fait: qui.some((id) => estComplet(t, id)) },
      ];
    };

    /** Un exemple de la même sorte, qui ne parle d’aucun morceau de la partie. */
    const exempleDe = (m: MorceauBlindTest): string => {
      const { exemples } = CATEGORIES_BLIND_TEST[m.categorie];
      return exemples.find((e) => !morceaux.some((x) => (x.oeuvre !== undefined ? x.oeuvre === e : e.includes(x.titre) || e.includes(x.artiste)))) ?? exemples[0] ?? "";
    };

    const afficherTele = (): void => {
      const t = courant();
      if (!t) return;
      const m = t.morceau;
      let vue: VueTeleBlindTest | null = null;
      if (etape === "annonce") {
        vue = { etape: "annonce", ...enTete(t), finA: t.debutA, voix: voixAnnonce(tours.length - 1), prochainExtrait: m.extrait };
      } else if (etape === "ecoute") {
        const indices = indicesDe(m);
        vue = {
          etape: "ecoute",
          ...enTete(t),
          extrait: { url: m.extrait, debutA: t.debutA },
          finA: t.finA,
          dureeMs: REPONDRE_MIN_MS,
          ...presentsComplets(t),
          joueurs: ids.map((id) => ({ joueurId: id, trouve: trouveDe(t.reponses.get(id)) })),
          indices: indices.slice(0, t.indicesDonnes),
          indicesTotal: indices.length,
          secours: indices,
          pas: pasDe(t, ids),
          prochainExtrait: prochainExtrait(),
        };
      } else if (etape === "revelation") {
        vue = {
          etape: "revelation",
          ...enTete(t),
          morceau: { ...reveleDe(m), pochette: m.pochette },
          finA: finEtapeA,
          voix: personneNATrouve(t) || tours.length === 1 ? "blind.reponse" : null,
          pointsManche: ids.map((id) => ({ joueurId: id, points: pointsDe(t.reponses.get(id)), trouve: trouveDe(t.reponses.get(id)) })).sort((a, b) => b.points - a.points),
          prochainExtrait: prochainExtrait(),
        };
      } else if (etape === "classement") {
        vue = { etape: "classement", joues: tours.length, manches, finA: finEtapeA, classement: classer().map((id) => ({ joueurId: id, score: scoreDe(id) })), prochainExtrait: prochainExtrait() };
      }
      if (vue) ctx.tele.afficher(vue);
    };

    const afficherTelephone = (id: IdJoueur): void => {
      const t = courant();
      if (!t) return;
      const rep = t.reponses.get(id);
      let vue: VueTelephoneBlindTest | null = null;
      if (etape === "annonce") {
        vue = { etape: "annonce", ...enTete(t), finA: t.debutA };
      } else if (etape === "ecoute") {
        vue = {
          etape: "saisie",
          ...enTete(t),
          finA: t.finA,
          dureeMs: REPONDRE_MIN_MS,
          cases: casesDe(t, id),
          complet: estComplet(t, id),
          points: pointsDe(rep),
          dernier: rep?.dernier ?? null,
          essais: rep?.essais ?? 0,
          indices: indicesDe(t.morceau).slice(0, t.indicesDonnes),
          exemple: exempleDe(t.morceau),
          pas: pasDe(t, [id]),
          ...presentsComplets(t),
        };
      } else if (etape === "revelation") {
        vue = { etape: "revelation", ...enTete(t), morceau: reveleDe(t.morceau), cases: casesDe(t, id), points: pointsDe(rep), score: scoreDe(id) };
      } else if (etape === "classement") {
        vue = { etape: "classement", joues: tours.length, manches, rang: classer().indexOf(id) + 1, score: scoreDe(id) };
      }
      if (vue) ctx.telephone(id).afficher(vue);
    };

    const afficherTout = (): void => {
      afficherTele();
      for (const id of ids) afficherTelephone(id);
    };

    // ---------- Déroulement ----------

    const annulerMinuteurs = (): void => {
      for (const m of minuteurs) m.annuler();
      minuteurs = [];
    };
    const apres = (ms: number, rappel: () => void): void => void minuteurs.push(ctx.horloge.apres(ms, rappel));
    /** Jamais une heure après la fin imposée par le moteur. */
    const borner = (heure: number): number => Math.min(heure, ctx.finJeuA() ?? heure);

    /** Une réplique au premier extrait, une autre au premier écran : pendant l’annonce, jamais sur la musique. */
    const voixAnnonce = (i: number): string | null => (i === premierEcran ? "blind.film" : i === 0 ? "blind.ecoute" : null);
    const dureeAnnonce = (i: number): number => {
      const voix = voixAnnonce(i);
      return Math.max(ANNONCE_MS, voix ? (dureeVoixMs(voix) ?? 0) + APRES_VOIX_MS : 0);
    };

    const suite = (): void => {
      annulerMinuteurs();
      const maintenant = ctx.horloge.maintenant();
      const reste = (ctx.finJeuA() ?? Number.POSITIVE_INFINITY) - maintenant;
      const plusRien = derniereManche({ manches }, tours.length) || ctx.presents().size === 0 || reste < EXTRAIT_MIN_MS;
      if (plusRien && (tours.length > 0 || manches === 0)) {
        etape = "fini";
        ctx.signaler.jeuTermine();
      } else if (etape !== "classement" && manches >= 8 && tours.length === Math.floor(manches / 2)) {
        etape = "classement";
        finEtapeA = maintenant + CLASSEMENT_MS;
        afficherTout();
        apres(CLASSEMENT_MS, suite);
      } else annoncer();
    };

    const annoncer = (): void => {
      const morceau = morceaux[tours.length];
      if (!morceau) return;
      const debutA = ctx.horloge.maintenant() + dureeAnnonce(tours.length);
      const finA = Math.max(debutA + 1_000, borner(debutA + REPONDRE_MIN_MS + REVELATION_MS) - REVELATION_MS);
      tours.push({ morceau, debutA, finA, indicesDonnes: 0, reponses: new Map() });
      etape = "annonce";
      afficherTout();
      apres(debutA - ctx.horloge.maintenant(), ecouter);
    };

    const ecouter = (): void => {
      const t = courant();
      if (!t || etape !== "annonce") return;
      annulerMinuteurs();
      etape = "ecoute";
      afficherTout();
      veiller(t);
      INDICES_MS.forEach((ms, i) => {
        if (t.debutA + ms >= t.finA) return;
        apres(t.debutA + ms - ctx.horloge.maintenant(), () => {
          t.indicesDonnes = i + 1;
          afficherTout();
        });
      });
    };

    /** Révèle la réponse à la fin de l’extrait, où qu’elle ait reculé entre-temps. */
    const veiller = (t: Tour): void => {
      const reste = t.finA - ctx.horloge.maintenant();
      if (reste <= 0) reveler();
      else apres(reste, () => veiller(t));
    };

    /** Quelqu’un écrit : on lui laisse le temps de finir. Rend `true` si la fin vient de reculer. */
    const prolonger = (t: Tour): boolean => {
      const finA = Math.min(ctx.horloge.maintenant() + SILENCE_MS, t.debutA + REPONDRE_MAX_MS, borner(Number.POSITIVE_INFINITY) - REVELATION_MS);
      if (finA <= t.finA) return false;
      t.finA = finA;
      return true;
    };

    const personneNATrouve = (t: Tour): boolean => ![...t.reponses.values()].some((r) => pointsDe(r) > 0);

    const reveler = (): void => {
      const t = courant();
      if (!t || etape !== "ecoute") return;
      annulerMinuteurs();
      etape = "revelation";
      const duree = personneNATrouve(t) ? REVELATION_VIDE_MS : REVELATION_MS;
      finEtapeA = borner(ctx.horloge.maintenant() + duree);
      afficherTout();
      apres(duree, suite);
    };

    const toutLeMondeATrouve = (): boolean => {
      const t = courant();
      if (!t) return false;
      const { attendus, complets } = presentsComplets(t);
      return attendus > 0 && complets === attendus;
    };

    /** La réponse trouvée le plus vite de la partie. */
    const plusRapide = (): string[] => {
      const trouves = tours.flatMap((t) => [...t.reponses].flatMap(([id, r]) => (r.trouve.principal ? [{ id, delai: r.trouve.principal.delai, nom: t.morceau.oeuvre ?? t.morceau.titre }] : [])));
      const mieux = trouves.sort((a, b) => a.delai - b.delai)[0];
      if (!mieux) return [];
      const pseudo = ctx.joueurs.find((j) => j.id === mieux.id)?.pseudo ?? mieux.id;
      return [`${pseudo} a trouvé «\u00A0${mieux.nom}\u00A0» en ${Math.max(1, Math.round(mieux.delai / 1000))}\u00A0s.`];
    };

    return {
      demarrerIntro() {
        const regle = ctx.dejaJoue ? RAPPEL : REGLE;
        const categories = [...new Set(morceaux.map((m) => CATEGORIES_BLIND_TEST[m.categorie].nom))];
        ctx.tele.afficher({ etape: "intro", regle, rappel: ctx.dejaJoue, manches, categories, prochainExtrait: prochainExtrait() } satisfies VueTeleBlindTest);
        for (const id of ids) ctx.telephone(id).afficher({ etape: "intro", regle, manches } satisfies VueTelephoneBlindTest);
      },

      demarrerJeu() {
        suite();
      },

      recevoir(joueur, message) {
        if (etape === "annonce") return "La musique arrive\u00A0: attends le début.";
        if (etape !== "ecoute") return "Attends le prochain extrait.";
        if (!ids.includes(joueur)) return undefined;
        const m = message as MessageBlindTest;
        const t = courant();
        if (!t || m.manche !== tours.length) return "Trop tard\u00A0: cet extrait est fini.";
        if ("ecrit" in m) {
          if (!estComplet(t, joueur) && prolonger(t)) afficherTout();
          return undefined;
        }
        const texte = m.texte.trim().slice(0, BLIND_TEST_TEXTE_MAX);
        if (!texte) return "Écris un titre ou un artiste.";
        const rep: Reponse = t.reponses.get(joueur) ?? { trouve: {}, essais: 0, dernier: null };
        if (rep.trouve.principal && rep.trouve.second) return "Tu as déjà tout trouvé.";
        if (rep.essais >= ESSAIS_MAX) return "Trop d’essais sur cet extrait\u00A0: attends le suivant.";

        const delai = Math.max(0, ctx.horloge.maintenant() - t.debutA);
        const juge = juger(texte, t.morceau, NOMS_CONNUS, rep.trouve);
        const nouvelles = (["principal", "second"] as const).filter((moitie) => juge[moitie] && !rep.trouve[moitie]);
        for (const moitie of nouvelles) rep.trouve[moitie] = { points: pointsMoitie(moitie, estEcran(t.morceau), delai), delai };
        rep.essais += 1;
        rep.dernier = { texte, trouve: nouvelles, presque: juge.presque && !rep.trouve[juge.presque] ? juge.presque : null };
        t.reponses.set(joueur, rep);

        const recule = !estComplet(t, joueur) && prolonger(t);
        if (toutLeMondeATrouve()) reveler();
        else if (nouvelles.length > 0 || recule) afficherTout(); // le compte de ceux qui ont trouvé change partout
        else {
          afficherTelephone(joueur);
          if (ctx.entrainement) afficherTele();
        }
        return undefined;
      },

      joueurDeconnecte() {
        // Le moteur a déjà retiré le joueur de ctx.presents() : c’était peut-être le dernier à chercher.
        if (etape !== "ecoute") return;
        if (toutLeMondeATrouve()) reveler();
        else afficherTout();
      },

      joueurReconnecte(joueur) {
        if (etape === "ecoute") afficherTout();
        else afficherTelephone(joueur);
      },

      bonneReponse(): ReponseBlindTest | undefined {
        const m = courant()?.morceau;
        if (etape !== "ecoute" || !m) return undefined;
        return { titre: m.titre, artiste: m.artiste, ...(m.oeuvre !== undefined ? { oeuvre: m.oeuvre } : {}) };
      },

      terminer(): ResultatMiniJeu {
        etape = "fini";
        annulerMinuteurs();
        const ordre = classer();
        resultat = {
          classement: ordre,
          stats: Object.fromEntries(ordre.map((id) => [id, { score: scoreDe(id), titres: compte(id, "principal"), artistes: compte(id, "second") }])),
          faitsMarquants: plusRapide(),
        };
        return resultat;
      },

      demarrerResultats() {
        const lignes = (resultat?.classement ?? ids).map((id) => ({ joueurId: id, score: scoreDe(id), titres: compte(id, "principal"), artistes: compte(id, "second") }));
        ctx.tele.afficher({ etape: "resultats", classement: lignes, manches: tours.length, issue, faitsMarquants: resultat?.faitsMarquants ?? [] } satisfies VueTeleBlindTest);
        lignes.forEach(({ joueurId, ...ligne }, i) => ctx.telephone(joueurId).afficher({ etape: "resultats", rang: i + 1, ...ligne, manches: tours.length, issue } satisfies VueTelephoneBlindTest));
      },

      detruire() {
        etape = "fini";
        annulerMinuteurs();
        tours.length = 0;
      },
    };
  },

  messages: S.ou(
    S.objet({ manche: S.entier(1, MANCHES), texte: S.chaine(BLIND_TEST_TEXTE_MAX * 2, 1) }),
    S.objet({ manche: S.entier(1, MANCHES), ecrit: S.enum(true) }),
  ),

  bot: botBlindTest,
};
