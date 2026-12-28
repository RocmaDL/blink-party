// Mesures sur beaucoup de parties simulées : les bots ont-ils l’air de joueurs, le rythme tient-il, le contenu change-t-il,
// rien ne fuit-il ? Les bornes sont ici, chacune avec sa raison ; aucune n’est propre à un jeu.
import type { IdJoueur, ModuleMiniJeu } from "../../src/mini-jeux/contrat.js";
import { ACTION_MIN_MS } from "../../src/mini-jeux/manches.js";
import { Alea } from "../../src/moteur/alea.js";
import type { EssaisMiniJeu } from "./essais.js";
import { PartieEssai, type OptionsPartie } from "./partie-essai.js";

export const BORNES = {
  /** Parties par mesure. À 200, l’écart type d’une proportion est de 3,5 points au plus : les bornes sont à plus de 3 écarts. */
  parties: 200,
  /** Joueurs par partie : la taille courante, et assez de bots pour que le hasard se voie. */
  joueurs: 4,
  /** Le joueur parfait gagne. Au-dessous, les bots font mieux que la meilleure réponse possible : ils la connaissent. */
  parfaitGagne: 0.9,
  /**
   * Jeu sans bonne réponse (`sansBonneReponse`, dans les essais) : qui lit la table gagne au moins une fois et demie sa part,
   * et finit devant un joueur au hasard dans 55 % de leurs duels. Au-dessous, réfléchir ne sert à rien.
   */
  lecteurParts: 1.5,
  lecteurDuel: 0.55,
  /** Celui qui ne touche pas son téléphone finit dernier. Au-dessous, les bots ne marquent pas : autant jouer seul. */
  muetDernier: 0.9,
  /**
   * Contre un joueur moyen (une question sur deux), un bot passe devant ni trop rarement ni trop souvent. À 10 %, sur les
   * 8 mini-jeux d’une partie, un joueur se fait battre par ce bot au moins une fois plus d’une fois sur deux
   * (1 − 0,9⁸ = 57 %) : on y croit encore. À 90 %, c’est l’inverse, le joueur a encore sa chance.
   */
  botDevant: [0.1, 0.9] as const,
  /** Entre bots, aucune place n’est avantagée : de la moitié au double de sa part. */
  partDesPlaces: [0.5, 2] as const,
  /** Lire la question et bouger le pouce prend au moins 1 s. */
  premierGesteMs: 1000,
  /** Deux bots qui répondent dans le même dixième de seconde sonnent faux ; le hasard en fait quelques-uns. */
  enChoeurMs: 50,
  enChoeur: 0.2,
  /** Un bot joue presque toujours : au plus une partie sur vingt sans rien envoyer. */
  participation: 0.95,
  /** Personne n’attend plus de 15 s sans rien pouvoir faire : la durée maximale d’un gros événement (DESIGN.md, PRD). */
  tempsMortMs: 15_000,
  /** Une action laissée au joueur dure au moins 60 s (règle de Rocma, 28/12/2026) : on parle, on rit, on se ressert à boire. */
  actionMs: ACTION_MIN_MS,
  /**
   * Deux parties au hasard commencent par la même question dans 2 % des cas au plus, soit 50 contenus équiprobables. Un
   * même mini-jeu tombe environ 4 fois dans une soirée de 8 tours : 6 paires, donc 12 % de risque de déjà-vu au plus.
   */
  memeQuestion: 0.02,
  /** Vues par seconde vers un appareil : autant que de messages permis dans l’autre sens (DEBIT_MAX_MESSAGES_PAR_SECONDE). */
  vuesParSeconde: 10,
  /** Téléphones qui connaissent la réponse par règle au même instant. À deux, ce n’est plus un secret : c’est une fuite déclarée. */
  auCourant: 1,
} as const;

type Parfait = (ctx: { vue: unknown; reponse: unknown; joueur: IdJoueur; maintenant: number }) => unknown;
const parfaitDe = (e: EssaisMiniJeu<never, never>): Parfait => e.parfait as unknown as Parfait;

const graineDe = (i: number): number => (i + 1) * 7919;

interface Geste {
  joueur: string;
  a: number;
  /** Une nouvelle vue, différente de la précédente, est arrivée sur son téléphone (ou le jeu s’est terminé). */
  retour: boolean;
}

/** Des humains parfaits jouent dès qu’ils le peuvent (après `delaiMs`), les autres se taisent. Rend leurs gestes acceptés. */
export function jouerParfait(p: PartieEssai, essais: EssaisMiniJeu<never, never>, qui: string[], delaiMs = 0, joue: (question: string) => boolean = () => true): Geste[] {
  const gestes: Geste[] = [];
  const parfait = parfaitDe(essais);
  const suivi = new Map(qui.map((id) => [id, { question: null as string | null, depuis: 0, pasAvant: 0 }]));
  // Personne n’a rien à faire : on saute au prochain minuteur. Sinon, un regard tous les dixièmes de seconde.
  let occupe = false;
  p.jusqua(() => {
    occupe = false;
    if (p.etat.sousPhase !== "jeu") return true;
    for (const id of qui) {
      if (p.etat.sousPhase !== "jeu") return true;
      const s = suivi.get(id)!;
      const question = p.question(id);
      if (question !== s.question) Object.assign(s, { question, depuis: p.maintenant, pasAvant: 0 });
      if (question === null || !joue(question)) continue;
      occupe = true;
      if (p.maintenant < s.depuis + delaiMs || p.maintenant < s.pasAvant) continue;
      const vue = p.vue(id);
      const message = parfait({ vue, reponse: p.reponse(), joueur: id, maintenant: p.maintenant });
      if (message === null || message === undefined) continue;
      const refus = p.envoyer(id, message);
      // Refusé (la question n’accepte pas encore de réponse…) : on réessaie une demi-seconde plus tard.
      if (refus !== null) s.pasAvant = p.maintenant + 500;
      else gestes.push({ joueur: id, a: p.maintenant, retour: p.etat.sousPhase !== "jeu" || JSON.stringify(p.vue(id)) !== JSON.stringify(vue) });
    }
    return p.etat.sousPhase !== "jeu";
  }, "la fin du jeu", () => (occupe ? 100 : p.pasJusquAuProchainMinuteur()));
  return gestes;
}

/** Laisse les bots jouer jusqu’au bout, d’un seul trait. */
function laisserJouer(p: PartieEssai): void {
  p.jusqua(() => p.etat.sousPhase !== "jeu", "la fin du jeu", () => p.pasJusquAuProchainMinuteur());
}

const taux = (n: number, total: number): number => (total === 0 ? 0 : n / total);

export interface MesureBots {
  parfaitGagne: number;
  muetDernier: number;
  botDevant: number;
  partsDesPlaces: Record<string, number>;
  premierGesteMs: number;
  enChoeur: number;
  participation: number;
  refus: string[];
}

export interface MesureLecteur {
  /** Victoires de qui lit la table, en nombre de fois sa part. */
  parts: number;
  /** Duels gagnés contre un joueur au hasard, assis à la même table. */
  duels: number;
}

/** Jeu sans bonne réponse : lire la table paie-t-il ? */
export function mesurerLecteur(m: ModuleMiniJeu, essais: EssaisMiniJeu<never, never>): MesureLecteur {
  const n = Math.max(m.declaration.joueursMin, Math.min(m.declaration.joueursMax, BORNES.joueurs));
  const lire = parfaitDe(essais);
  const hasard = essais.sansBonneReponse?.hasard as unknown as (ctx: { vue: unknown; joueur: IdJoueur; tirer: () => number }) => unknown;
  let gagne = 0;
  let duels = 0;
  for (let i = 0; i < BORNES.parties; i++) {
    const graine = graineDe(i);
    const a = new PartieEssai(m, n, { humains: 1, graine });
    jouerParfait(a, essais, ["j1"], 3000);
    if (a.classement[0] === "j1") gagne++;
    const b = new PartieEssai(m, n, { humains: 2, graine });
    const de = new Alea(graine);
    const ensemble: Parfait = (ctx) => (ctx.joueur === "j1" ? lire(ctx) : hasard({ vue: ctx.vue, joueur: ctx.joueur, tirer: () => de.suivant() }));
    jouerParfait(b, { ...essais, parfait: ensemble } as unknown as EssaisMiniJeu<never, never>, ["j1", "j2"], 3000);
    if (b.classement.indexOf("j1") < b.classement.indexOf("j2")) duels++;
  }
  return { parts: (gagne / BORNES.parties) * n, duels: duels / BORNES.parties };
}

export function mesurerBots(m: ModuleMiniJeu, essais: EssaisMiniJeu<never, never>): MesureBots {
  const n = Math.max(m.declaration.joueursMin, Math.min(m.declaration.joueursMax, BORNES.joueurs));
  const N = BORNES.parties;
  let parfaitGagne = 0;
  let muetDernier = 0;
  let botDevant = 0;
  const victoires: Record<string, number> = {};
  let premierGesteMs = Number.POSITIVE_INFINITY;
  let paires = 0;
  let ensemble = 0;
  let actifs = 0;
  const refus = new Set<string>();

  for (let i = 0; i < N; i++) {
    const graine = graineDe(i);
    // 1. Un humain parfait, qui met 3 s à répondre, contre des bots.
    const a = new PartieEssai(m, n, { humains: 1, graine });
    jouerParfait(a, essais, ["j1"], 3000);
    if (a.classement[0] === "j1") parfaitGagne++;

    // 2. Un humain qui ne touche pas son téléphone.
    const b = new PartieEssai(m, n, { humains: 1, graine });
    laisserJouer(b);
    if (b.classement.at(-1) === "j1") muetDernier++;

    // 3. Un humain moyen : parfait une question sur deux, muet sinon.
    const c = new PartieEssai(m, n, { humains: 1, graine });
    const pile = new Alea(graine);
    const choix = new Map<string, boolean>();
    jouerParfait(c, essais, ["j1"], 3000, (q) => {
      if (!choix.has(q)) choix.set(q, pile.suivant() < 0.5);
      return choix.get(q)!;
    });
    botDevant += taux(c.classement.indexOf("j1"), n - 1);

    // 4. Que des bots : gestes et places.
    const d = new PartieEssai(m, n, { humains: 0, graine });
    laisserJouer(d);
    const gagnant = d.classement[0] as string;
    victoires[gagnant] = (victoires[gagnant] ?? 0) + 1;
    for (const x of d.messages) if (x.refus !== null) refus.add(`${JSON.stringify(x.message).slice(0, 80)} : ${x.refus}`);
    actifs += new Set(d.messages.filter((x) => x.refus === null).map((x) => x.joueur)).size;
    const premiers = premiersGestes(m, d);
    for (const g of premiers) premierGesteMs = Math.min(premierGesteMs, g.apres);
    for (const [k, g] of premiers.entries()) {
      for (const autre of premiers.slice(k + 1)) {
        if (autre.question !== g.question) continue;
        paires++;
        if (Math.abs(autre.a - g.a) < BORNES.enChoeurMs) ensemble++;
      }
    }
  }
  const partsDesPlaces = Object.fromEntries(Array.from({ length: n }, (_, k) => [`j${k + 1}`, taux(victoires[`j${k + 1}`] ?? 0, N) * n]));
  return { parfaitGagne: parfaitGagne / N, muetDernier: muetDernier / N, botDevant: botDevant / N, partsDesPlaces, premierGesteMs, enChoeur: taux(ensemble, paires), participation: taux(actifs, N * n), refus: [...refus].slice(0, 5) };
}

/** Premier message de chaque joueur à chaque question, et le temps écoulé depuis qu’elle est apparue sur son téléphone. */
function premiersGestes(m: ModuleMiniJeu, p: PartieEssai): { joueur: string; question: string; a: number; apres: number }[] {
  const sortie: { joueur: string; question: string; a: number; apres: number }[] = [];
  for (const joueur of p.joueurs) {
    const questions: { question: string; a: number; faite: boolean }[] = [];
    for (const v of p.vues) {
      if (v.cible !== joueur || v.sousPhase !== "jeu") continue;
      const q = m.bot.question(v.vue);
      if (q !== null && q !== questions.at(-1)?.question) questions.push({ question: q, a: v.a, faite: false });
    }
    for (const msg of p.messages) {
      if (msg.joueur !== joueur) continue;
      const q = questions.filter((x) => x.a <= msg.a).at(-1);
      if (!q || q.faite) continue;
      q.faite = true;
      sortie.push({ joueur, question: q.question, a: msg.a, apres: msg.a - q.a });
    }
  }
  return sortie;
}

/** Plus longue attente d’un joueur qui répond aussitôt qu’il le peut, et gestes restés sans retour à l’écran. */
export function mesurerRythme(m: ModuleMiniJeu, essais: EssaisMiniJeu<never, never>): { attenteMs: number; sansRetour: number; gestes: number } {
  let attenteMs = 0;
  let sansRetour = 0;
  let total = 0;
  for (let i = 0; i < 5; i++) {
    const p = new PartieEssai(m, m.declaration.joueursMin, { graine: graineDe(i) });
    const debut = p.maintenant;
    const gestes = jouerParfait(p, essais, p.joueurs);
    const fin = p.maintenant;
    total += gestes.length;
    sansRetour += gestes.filter((g) => !g.retour).length;
    for (const id of p.joueurs) {
      const instants = [debut, ...gestes.filter((g) => g.joueur === id).map((g) => g.a), fin];
      for (let k = 1; k < instants.length; k++) attenteMs = Math.max(attenteMs, instants[k]! - instants[k - 1]!);
    }
  }
  return { attenteMs, sansRetour, gestes: total };
}

export interface MesureDuree {
  /** Joueurs par partie. */
  n: number;
  /** Tous les téléphones répondent dès qu’ils le peuvent : la phase jeu la plus courte et la plus longue. */
  aussitotMs: readonly [number, number];
  /** Personne ne répond : idem. */
  muetsMs: readonly [number, number];
}

/** Durée réelle de la phase jeu, au minimum et au maximum de joueurs, quand tous répondent aussitôt et quand personne ne répond. */
export function mesurerDuree(m: ModuleMiniJeu, essais: EssaisMiniJeu<never, never>, parties = 10): MesureDuree[] {
  return [...new Set([m.declaration.joueursMin, m.declaration.joueursMax])].map((n) => {
    const aussitot: number[] = [];
    const muets: number[] = [];
    for (let i = 0; i < parties; i++) {
      const rapide = new PartieEssai(m, n, { graine: graineDe(i) });
      jouerParfait(rapide, essais, rapide.joueurs);
      aussitot.push(rapide.temps);
      const lent = new PartieEssai(m, n, { graine: graineDe(i) });
      lent.finir();
      muets.push(lent.temps);
    }
    return { n, aussitotMs: [Math.min(...aussitot), Math.max(...aussitot)], muetsMs: [Math.min(...muets), Math.max(...muets)] };
  });
}

/**
 * Temps laissé pour jouer quand personne ne répond : la question restée le moins longtemps ouverte sur un téléphone, et
 * laquelle. Une question que la fin du jeu coupe compte aussi : le joueur n’a pas eu plus de temps.
 */
export function mesurerTempsDeJouer(m: ModuleMiniJeu, parties = 5): { ms: number; ou: string } {
  let ms = Number.POSITIVE_INFINITY;
  let ou = "aucune question posée";
  for (const n of new Set([m.declaration.joueursMin, m.declaration.joueursMax])) {
    for (let i = 0; i < parties; i++) {
      const p = new PartieEssai(m, n, { graine: graineDe(i) });
      p.finir();
      for (const joueur of p.joueurs) {
        let ouverte = null as { question: string; a: number } | null;
        for (const v of p.vues) {
          if (v.cible !== joueur || v.sousPhase === "intro") continue;
          const question = v.sousPhase === "jeu" ? m.bot.question(v.vue) : null;
          if (question === (ouverte?.question ?? null)) continue;
          if (ouverte && v.a - ouverte.a < ms) {
            ms = v.a - ouverte.a;
            ou = `« ${ouverte.question} », ${joueur}, ${n} joueurs`;
          }
          ouverte = question === null ? null : { question, a: v.a };
        }
      }
    }
  }
  return { ms, ou };
}

export interface MesureEntrainement {
  /** À quoi ressemble la table : « 3 joueurs muets »… */
  table: string;
  /** Durée de l’entraînement ; `ENTRAINEMENT_MAX_MS` quand c’est le moteur qui l’a arrêté. */
  ms: number;
}

/** L’entraînement joué par des muets, des joueurs parfaits, des bots, et avec un départ suivi d’un retour. Lève les erreurs du jeu. */
export function mesurerEntrainement(m: ModuleMiniJeu, essais: EssaisMiniJeu<never, never>, parties = 3): MesureEntrainement[] {
  const mesures: MesureEntrainement[] = [];
  for (const n of new Set([m.declaration.joueursMin, m.declaration.joueursMax])) {
    for (let i = 0; i < parties; i++) {
      const partie = (humains = n): PartieEssai => new PartieEssai(m, n, { graine: graineDe(i), humains, entrainement: true });
      const noter = (table: string, p: PartieEssai): void => {
        p.finir();
        mesures.push({ table: `${n} joueurs ${table}`, ms: p.temps });
      };
      noter("muets", partie());
      const parfaite = partie();
      jouerParfait(parfaite, essais, parfaite.joueurs);
      noter("qui répondent aussitôt", parfaite);
      noter("bots", partie(0));
      const departs = partie();
      departs.deconnecter("j1");
      departs.avancer(2000);
      if (departs.etat.sousPhase === "jeu") departs.reconnecter("j1");
      noter("muets, dont un qui part et revient", departs);
    }
  }
  return mesures;
}

/** Part des paires de parties qui commencent par la même question (réponse attendue, ou vues de la première question). */
export function mesurerRepetition(m: ModuleMiniJeu): number {
  const vues = new Map<string, number>();
  const N = 200;
  for (let i = 0; i < N; i++) {
    const p = new PartieEssai(m, m.declaration.joueursMin, { graine: graineDe(i) });
    p.jusquaQuestion();
    const reponse = p.reponse();
    const cle = JSON.stringify(reponse ?? [p.vue("tele"), p.vue("j1")]);
    vues.set(cle, (vues.get(cle) ?? 0) + 1);
  }
  let memes = 0;
  for (const k of vues.values()) memes += (k * (k - 1)) / 2;
  return memes / ((N * (N - 1)) / 2);
}

/** Valeurs assez particulières pour être reconnues dans une vue : textes de 3 lettres et plus, nombres peu courants. */
export function valeursReconnaissables(v: unknown): (string | number)[] {
  if (typeof v === "string") return v.trim().length >= 3 ? [v.trim().toLowerCase()] : [];
  if (typeof v === "number") return Math.abs(v) >= 10 || !Number.isInteger(v) ? [v] : [];
  if (Array.isArray(v)) return v.flatMap(valeursReconnaissables);
  if (v && typeof v === "object") return Object.values(v).flatMap(valeursReconnaissables);
  return [];
}

function contient(vue: unknown, valeur: string | number): boolean {
  if (typeof vue === "string") return typeof valeur === "string" ? vue.toLowerCase().includes(valeur) : new RegExp(`(^|[^\\d.,])${String(valeur).replace(".", "[.,]")}($|[^\\d])`).test(vue);
  if (typeof vue === "number") return vue === valeur;
  if (Array.isArray(vue)) return vue.some((x) => contient(x, valeur));
  if (vue && typeof vue === "object") return Object.values(vue).some((x) => contient(x, valeur));
  return false;
}

/**
 * Fuites : la bonne réponse dans la vue d’un téléphone ou à l’écran de la télé ; le choix d’un joueur chez un autre,
 * pendant que la question est encore ouverte. Une coïncidence arrive, une fuite se répète : on compte la part des parties.
 * `auCourant` : le plus de téléphones qui se disent dans le secret (`saitLaReponse`) au même instant ; seuls ceux-là sont
 * dispensés, jamais la télé.
 */
export async function mesurerFuites(m: ModuleMiniJeu, essais: EssaisMiniJeu<never, never>, texteTele: (p: PartieEssai) => Promise<string>): Promise<{ reponse: number; choix: number; auCourant: number; exemples: string[] }> {
  const N = 20;
  let reponse = 0;
  let choix = 0;
  const exemples: string[] = [];
  for (let i = 0; i < N; i++) {
    const p = new PartieEssai(m, m.declaration.joueursMin, { graine: graineDe(i) });
    p.jusquaQuestion();
    const secrets = valeursReconnaissables(p.reponse());
    const ecran = await texteTele(p);
    const dehors = p.joueurs.filter((id) => !saitLaReponse(essais, p.vue(id)));
    const fuite = secrets.find((s) => dehors.some((id) => contient(p.vue(id), s)) || contient(ecran, s));
    if (fuite !== undefined) {
      reponse++;
      exemples.push(`réponse « ${fuite} » visible avant la révélation`);
    }
    // j1 répond dès qu’il le peut ; j2 ne fait rien : sa question reste ouverte.
    const parfait = parfaitDe(essais);
    let message: unknown = null;
    const question = p.question("j2");
    p.jusqua(() => {
      if (p.question("j2") !== question) return true;
      const essai = parfait({ vue: p.vue("j1"), reponse: p.reponse(), joueur: "j1", maintenant: p.maintenant });
      if (essai !== null && essai !== undefined && p.envoyer("j1", essai) === null) message = essai;
      return message !== null;
    }, "un premier message accepté");
    if (message === null || p.question("j2") !== question) continue;
    const apres = await texteTele(p);
    const vu = valeursReconnaissables(message).find((v) => contient(p.vue("j2"), v) || contient(apres, v));
    if (vu !== undefined) {
      choix++;
      exemples.push(`choix de j1 « ${vu} » visible chez les autres avant la fin de la question`);
    }
  }
  return { reponse: reponse / N, choix: choix / N, auCourant: compterAuCourant(m, essais), exemples: [...new Set(exemples)].slice(0, 3) };
}

const saitLaReponse = (e: EssaisMiniJeu<never, never>, vue: unknown): boolean => (e.saitLaReponse as ((vue: unknown) => boolean) | undefined)?.(vue) ?? false;

/** Le plus de téléphones au courant de la réponse au même instant, sur des parties entières de bots. */
function compterAuCourant(m: ModuleMiniJeu, essais: EssaisMiniJeu<never, never>): number {
  if (!essais.saitLaReponse) return 0;
  let max = 0;
  for (const n of new Set([m.declaration.joueursMin, m.declaration.joueursMax])) {
    const p = new PartieEssai(m, n, { humains: 0, graine: graineDe(n) });
    laisserJouer(p);
    const auCourant = new Set<string>();
    const vues = p.vues.filter((v) => v.cible !== "tele" && v.sousPhase === "jeu");
    for (const [i, v] of vues.entries()) {
      if (saitLaReponse(essais, v.vue)) auCourant.add(v.cible);
      else auCourant.delete(v.cible);
      // Les vues d’un même instant partent l’une après l’autre : on compte une fois qu’elles sont toutes arrivées.
      if (vues[i + 1]?.a !== v.a) max = Math.max(max, auCourant.size);
    }
  }
  return max;
}

/** Plus grand nombre de vues reçues par un appareil en une seconde, au nombre maximal de joueurs. */
export function mesurerDebit(m: ModuleMiniJeu, options: OptionsPartie = {}): number {
  const p = new PartieEssai(m, m.declaration.joueursMax, { humains: 0, ...options });
  laisserJouer(p);
  let max = 0;
  for (const cible of ["tele", ...p.joueurs]) {
    const instants = p.vues.filter((v) => v.cible === cible).map((v) => v.a);
    for (const [i, a] of instants.entries()) max = Math.max(max, instants.slice(i).filter((b) => b < a + 1000).length);
  }
  return max;
}
