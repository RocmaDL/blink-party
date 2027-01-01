// Essais du mini-jeu « Passager clandestin ». `verifierMiniJeu` ajoute seul la conformité au contrat, les mesures des
// bots, le rythme, les fuites et les écrans ; ici, les essais de la règle, rangés par famille (docs/mini-jeux/normes.md).
// Lancer : npm run verifier-mini-jeu -- passager-clandestin --rapide
import { describe, expect, it } from "vitest";
import type { VueTelephonePassagerClandestin } from "@blink/shared";
import { passagerClandestin } from "../src/mini-jeux/passager-clandestin.js";
import { VAGUES } from "../src/mini-jeux/passager-clandestin-mots.js";
import { normaliser } from "../src/mini-jeux/passager-clandestin-regles.js";
import { Alea } from "../src/moteur/alea.js";
import { PartieEssai as Partie } from "./conformite/partie-essai.js";
import { verifierMiniJeu, type PartieEssai } from "./conformite/verifier.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type V = Record<string, any>;
const DEPARTAGE = passagerClandestin.declaration.regleDepartage.fr;

const vue = (p: PartieEssai, cible: string): V => p.vue<V>(cible) ?? {};
const etape = (p: PartieEssai): string => vue(p, "tele").etape as string;
const numero = (p: PartieEssai): number => vue(p, "tele").numero as number;
const passagerDe = (p: PartieEssai): string => p.joueurs.find((id) => vue(p, id).role === "passager") as string;
const motDe = (p: PartieEssai): string => p.joueurs.map((id) => vue(p, id).mot as string | null).find((m) => m) as string;
const jusqua = (p: PartieEssai, e: string): void => p.jusqua(() => etape(p) === e, `l’étape « ${e} »`);
const indice = (p: PartieEssai, id: string, mot = "Zigzag"): string | null => p.envoyer(id, { numero: numero(p), indice: mot });
const voter = (p: PartieEssai, id: string, cible: string): string | null => p.envoyer(id, { numero: numero(p), vote: cible });
const deviner = (p: PartieEssai, id: string, mot: string): string | null => p.envoyer(id, { numero: numero(p), devine: mot });
/** Tout le monde (ou `qui`) donne son indice ; le vote s’ouvre un instant après. */
function tousIndices(p: PartieEssai, qui = p.joueurs): void {
  for (const id of qui) expect(indice(p, id)).toBeNull();
  jusqua(p, "vote");
}
const gains = (p: PartieEssai): Record<string, number> => Object.fromEntries((vue(p, "tele").points as V[]).map((x) => [x.joueurId, x.gain]));

/** Tout le monde donne son indice, l’équipage vote contre le passager, qui vote contre le premier équipier : le passager descend. */
function demasquer(p: PartieEssai): { passager: string; equipage: string[]; mot: string } {
  const passager = passagerDe(p);
  const mot = motDe(p);
  const equipage = p.joueurs.filter((id) => id !== passager);
  tousIndices(p);
  for (const id of equipage) expect(voter(p, id, passager)).toBeNull();
  expect(voter(p, passager, equipage[0] as string)).toBeNull();
  jusqua(p, "chance");
  return { passager, equipage, mot };
}

/** Le mot tapé autrement : capitales, sans accents, au pluriel. */
const autrement = (mot: string): string => {
  const sans = mot.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  return /[SX]$/.test(sans) ? sans : `${sans}S`;
};

/** Ce qu’un joueur parfait enverrait pour cette vue (aussi utilisé par l’essai « tout le monde répond aussitôt »). */
function parfait({ vue: v, reponse, joueur }: { vue: VueTelephonePassagerClandestin; reponse: unknown; joueur: string }): unknown {
  if (v.etape === "indices" && v.enJeu && v.monIndice === null) return { numero: v.numero, indice: "Zigzag" };
  if (v.etape === "vote" && v.enJeu && v.monVote === null && v.candidats.length > 0) {
    const ids = v.candidats.map((c) => c.joueurId).filter((id) => id !== joueur);
    return { numero: v.numero, vote: typeof reponse === "string" && ids.includes(reponse) ? reponse : ids[0] };
  }
  if (v.etape === "chance" && v.moi && v.maProposition === null && typeof reponse === "string") return { numero: v.numero, devine: reponse };
  return null;
}

verifierMiniJeu<VueTelephonePassagerClandestin, string>(passagerClandestin, {
  parfait,

  regle: {
    "l’équipage démasque le passager, qui se trompe de mot : chaque équipier marque 1, le passager rien": (t) => {
      const p = t.partie(4);
      const { passager, equipage, mot } = demasquer(p);
      expect(vue(p, passager)).toMatchObject({ etape: "chance", moi: true });
      expect(deviner(p, passager, "zzz")).toBeNull();
      expect(vue(p, "tele")).toMatchObject({ etape: "bilan", gagnant: "equipage", mot, passager, proposition: "zzz" });
      expect(gains(p)).toEqual({ ...Object.fromEntries(equipage.map((id) => [id, 1])), [passager]: 0 });
    },
    "démasqué, le passager qui devine le mot (capitales, sans accents, au pluriel) gagne 3 points": (t) => {
      const p = t.partie(4);
      const { passager, equipage, mot } = demasquer(p);
      expect(deviner(p, passager, autrement(mot))).toBeNull();
      expect(vue(p, "tele")).toMatchObject({ etape: "bilan", gagnant: "passager" });
      expect(gains(p)).toEqual({ ...Object.fromEntries(equipage.map((id) => [id, 0])), [passager]: 3 });
    },
    "égalité : second vote entre les ex æquo seulement ; nouvelle égalité, personne ne descend": (t) => {
      const p = t.partie(4);
      tousIndices(p);
      voter(p, "j1", "j2");
      voter(p, "j2", "j1");
      voter(p, "j3", "j2");
      voter(p, "j4", "j1");
      p.jusqua(() => vue(p, "tele").second === true, "le second vote");
      expect(vue(p, "tele").candidats).toEqual(["j1", "j2"]);
      expect(vue(p, "j3").candidats.map((c: V) => c.joueurId).sort()).toEqual(["j1", "j2"]);
      expect(voter(p, "j3", "j4")).toBe("Vote pour l’un des ex æquo, pas pour toi.");
      voter(p, "j1", "j2");
      voter(p, "j2", "j1");
      voter(p, "j3", "j1");
      voter(p, "j4", "j2");
      jusqua(p, "revelation");
      expect(vue(p, "tele")).toMatchObject({ elimine: null, egalite: true });
      p.jusqua(() => etape(p) === "indices", "la manche suivante");
      expect(vue(p, "tele")).toMatchObject({ numero: 2, enJeu: expect.arrayContaining([expect.objectContaining({ joueurId: "j1" }), expect.objectContaining({ joueurId: "j2" })]) });
    },
    "personne ne le démasque : le passager tient trois manches et gagne 3 points, l’équipage muet rien": (t) => {
      const p = t.partie(3);
      const passager = passagerDe(p);
      const manches: number[] = [];
      while (etape(p) !== "bilan") {
        p.jusqua(() => etape(p) === "indices" || etape(p) === "bilan", "une manche");
        if (etape(p) !== "indices") break;
        manches.push(vue(p, "tele").numero);
        expect(indice(p, passager)).toBeNull();
        p.jusqua(() => etape(p) !== "indices", "la fin des indices");
      }
      expect(manches).toEqual([1, 2, 3]);
      expect(vue(p, "tele")).toMatchObject({ etape: "bilan", gagnant: "passager" });
      expect(gains(p)).toEqual({ ...Object.fromEntries(p.joueurs.map((id) => [id, 0])), [passager]: 3 });
    },
  },

  score: {
    "le passager qui gagne sa traversée passe devant l’équipage": (t) => {
      const p = t.partie(3);
      const { passager, mot } = demasquer(p);
      deviner(p, passager, mot);
      expect(p.finir()[0]).toBe(passager);
    },
    "les résultats affichent le score exact : 1 par équipier gagnant, 0 au passager, et la partie finit après une traversée": (t) => {
      const p = t.partie(4);
      const { passager, equipage } = demasquer(p);
      deviner(p, passager, "zzz");
      jusqua(p, "bilan");
      p.finir();
      const classement = vue(p, "tele").classement as V[];
      expect(classement.map((c) => c.score)).toEqual([1, 1, 1, 0]);
      expect(classement.at(-1)).toEqual({ joueurId: passager, score: 0 });
      expect(new Set(classement.slice(0, 3).map((c) => c.joueurId))).toEqual(new Set(equipage));
      expect(vue(p, passager)).toMatchObject({ etape: "resultats", rang: 4, score: 0 });
      expect(p.vues.filter((v) => v.cible === "tele" && (v.vue as V).etape === "bilan").length).toBeGreaterThan(0);
      expect(new Set(p.vues.filter((v) => v.cible === "tele" && v.sousPhase === "jeu").map((v) => (v.vue as V).numero))).toEqual(new Set([1]));
    },
  },

  departage: {
    "à points égaux, le plus de votes contre le vrai passager passe devant": async (t) => {
      const p = t.partie(4);
      const passager = passagerDe(p);
      const [a, b, c] = p.joueurs.filter((id) => id !== passager) as [string, string, string];
      tousIndices(p);
      voter(p, a, passager);
      voter(p, b, passager);
      voter(p, c, a);
      voter(p, passager, b);
      jusqua(p, "chance");
      deviner(p, passager, "zzz");
      expect(gains(p)).toMatchObject({ [a]: 1, [b]: 1, [c]: 1 });
      const classement = p.finir();
      // a et b ont voté contre le passager, c non : à 1 point chacun, c finit derrière eux.
      expect(classement.slice(2)).toEqual([c, passager]);
      expect(await p.ecran("tele")).toContain(DEPARTAGE);
    },
    "à points et votes justes égaux, les réponses les plus rapides passent devant": (t) => {
      const p = t.partie(4);
      const passager = passagerDe(p);
      const [a, b, c] = p.joueurs.filter((id) => id !== passager) as [string, string, string];
      // c donne son indice tout de suite, b après 5 s, a après 10 s ; puis tous votent contre le passager dans le même ordre.
      indice(p, c);
      p.avancer(5_000);
      indice(p, b);
      p.avancer(5_000);
      indice(p, a);
      indice(p, passager);
      jusqua(p, "vote");
      voter(p, c, passager);
      p.avancer(2_000);
      voter(p, b, passager);
      p.avancer(2_000);
      voter(p, a, passager);
      voter(p, passager, a);
      jusqua(p, "chance");
      deviner(p, passager, "zzz");
      expect(p.finir()).toEqual([c, b, a, passager]);
    },
  },

  messages: {
    "un message mal formé est refusé et ne compte pas": (t) => {
      const p = t.partie(3);
      for (const m of [{ numero: 1, indice: 42 }, { numero: 1 }, { indice: "fruit" }, null, "fruit", { numero: 1, indice: "fruit", vote: "j2" }]) {
        expect(p.envoyer("j1", m), JSON.stringify(m)).toBe("Message invalide.");
      }
      expect(vue(p, "j1").monIndice).toBeNull();
    },
    "hors des règles : refus qui disent quoi faire": (t) => {
      const p = t.partie(3);
      const equipier = p.joueurs.find((id) => id !== passagerDe(p)) as string;
      expect(indice(p, equipier, "deux mots")).toBe("Un seul mot, sans espace.");
      expect(indice(p, equipier, "x".repeat(25))).toBe("Un mot de 1 à 24 caractères.");
      expect(indice(p, equipier, "1234")).toBe("Écris un mot avec des lettres.");
      expect(indice(p, equipier, autrement(motDe(p)))).toBe("Ton indice ne peut pas être le mot lui-même.");
      expect(vue(p, equipier).monIndice).toBeNull();
      tousIndices(p);
      expect(voter(p, "j1", "j1")).toBe("Vote pour un autre joueur encore à bord.");
      expect(voter(p, "j1", "j9")).toBe("Vote pour un autre joueur encore à bord.");
    },
    "hors du moment : en double, trop tôt, trop tard": (t) => {
      const p = t.partie(3);
      expect(voter(p, "j1", "j2")).toBe("Le vote n’a pas commencé.");
      expect(deviner(p, "j1", "pomme")).toBe("Pas de dernière chance en cours.");
      expect(indice(p, "j1")).toBeNull();
      expect(indice(p, "j1", "autre")).toBe("Tu as déjà donné ton indice.");
      indice(p, "j2");
      indice(p, "j3");
      jusqua(p, "vote");
      expect(voter(p, "j1", "j2")).toBeNull();
      expect(voter(p, "j1", "j2")).toBe("C’est déjà ton vote.");
      expect(p.envoyer("j1", { numero: numero(p) + 1, vote: "j3" })).toBe("Trop tard, la partie a avancé.");
      expect(indice(p, "j2", "encore")).toBe("Le temps des indices est fini.");
    },
  },

  bots: {
    "l’équipage bot donne un indice d’un mot qui n’est pas le mot, le passager bot un mot vague": (t) => {
      const p = t.partie(8, { humains: 0 });
      const passager = passagerDe(p);
      const mot = motDe(p);
      jusqua(p, "vote");
      const recus = p.messages.filter((m) => m.refus === null);
      expect(recus.map((m) => m.joueur).sort()).toEqual([...p.joueurs].sort());
      for (const { joueur, message } of recus) {
        const { indice: i } = message as { indice: string };
        expect(i).toMatch(/^\S+$/);
        if (joueur === passager) expect(VAGUES).toContain(i);
        else expect(normaliser(i)).not.toBe(normaliser(mot));
      }
    },
    "les bots ne disent pas tous la même chose, ni en même temps, et votent": (t) => {
      const p = t.partie(8, { humains: 0, graine: 3 });
      p.finir();
      const recus = p.messages.filter((m) => m.refus === null);
      const indices = recus.map((m) => (m.message as { indice?: string }).indice).filter(Boolean);
      expect(new Set(indices).size).toBeGreaterThan(3);
      expect(new Set(recus.map((m) => m.a)).size).toBeGreaterThan(6);
      expect(recus.some((m) => "vote" in (m.message as object))).toBe(true);
    },
  },

  absences: {
    "le dernier attendu s’en va pendant les indices : le vote commence aussitôt": (t) => {
      const p = t.partie(4);
      for (const id of ["j1", "j2", "j3"]) indice(p, id);
      expect(etape(p)).toBe("indices");
      p.deconnecter("j4");
      p.avancer(700);
      expect(etape(p)).toBe("vote");
    },
    "le passager démasqué s’en va pendant sa dernière chance : l’équipage gagne aussitôt": (t) => {
      const p = t.partie(4);
      const { passager } = demasquer(p);
      p.deconnecter(passager);
      expect(vue(p, "tele")).toMatchObject({ etape: "bilan", gagnant: "equipage", proposition: null });
      expect(p.finir().at(-1)).toBe(passager);
    },
  },

  reconnexion: {
    "revenu pendant les indices, on peut encore donner le sien": (t) => {
      const p = t.partie(4);
      p.deconnecter("j2");
      p.avancer(2_000);
      p.reconnecter("j2");
      expect(vue(p, "j2")).toMatchObject({ etape: "indices", monIndice: null, enJeu: true });
      expect(indice(p, "j2")).toBeNull();
      expect(vue(p, "tele").ontEnvoye).toContain("j2");
    },
    "revenu après avoir voté, on retrouve son vote": (t) => {
      const p = t.partie(4);
      tousIndices(p);
      expect(voter(p, "j3", "j1")).toBeNull();
      p.deconnecter("j3");
      p.avancer(1_000);
      p.reconnecter("j3");
      expect(vue(p, "j3")).toMatchObject({ etape: "vote", monVote: "j1" });
      expect(voter(p, "j3", "j1")).toBe("C’est déjà ton vote.");
    },
  },

  bornes: {
    "à 3 joueurs, le troisième donne son indice, vote et est classé": (t) => {
      const p = t.partie(3);
      expect(indice(p, "j3")).toBeNull();
      expect(vue(p, "tele").ontEnvoye).toEqual(["j3"]);
      indice(p, "j1");
      indice(p, "j2");
      p.avancer(700);
      expect(etape(p)).toBe("vote");
      expect(voter(p, "j3", "j1")).toBeNull();
      expect(new Set(p.finir())).toEqual(new Set(["j1", "j2", "j3"]));
    },
    "à 10 joueurs, le dixième est attendu, vote et est classé": (t) => {
      const p = t.partie(10);
      for (const id of p.joueurs.slice(0, 9)) indice(p, id);
      expect(etape(p)).toBe("indices");
      expect(indice(p, "j10")).toBeNull();
      p.avancer(700);
      expect(etape(p)).toBe("vote");
      expect(vue(p, "j10").candidats).toHaveLength(9);
      expect(p.finir()).toHaveLength(10);
    },
  },

  temps: {
    "personne ne joue : chaque action dure 60 s, puis la traversée finit seule après trois manches, sur un bilan": (t) => {
      const p = t.partie(3);
      expect(vue(p, "j1").finA - p.maintenant).toBe(60_000);
      jusqua(p, "vote");
      expect(vue(p, "j1").finA - p.maintenant).toBe(60_000);
      p.finir();
      const enJeu = p.vues.filter((v) => v.cible === "tele" && v.sousPhase === "jeu").map((v) => v.vue as V);
      expect(enJeu.at(-1)?.etape).toBe("bilan");
      expect(Math.max(...enJeu.map((v) => v.numero as number))).toBe(3);
      // 3 × (60 s d’indices + 60 s de vote + 3 s de révélation) + 5 s de bilan.
      expect(p.temps).toBe(374_000);
      expect(p.temps).toBeLessThan(passagerClandestin.declaration.dureeJeuSecondes * 1000);
    },
    "tout le monde répond aussitôt : la traversée finit dès que le passager est démasqué et a tenté sa chance": (t) => {
      const p = t.partie(3);
      p.jusqua(() => {
        for (const id of p.joueurs) {
          const message = parfait({ vue: p.vue<VueTelephonePassagerClandestin>(id), reponse: p.reponse(), joueur: id });
          if (message && p.etat.sousPhase === "jeu") p.envoyer(id, message);
        }
        return p.etat.sousPhase !== "jeu";
      }, "la fin du jeu");
      expect(p.temps).toBeLessThan(30_000);
      expect((p.vues.filter((v) => v.cible === "tele" && v.sousPhase === "jeu").at(-1)?.vue as V).etape).toBe("bilan");
    },
    "phase raccourcie par le moteur : chaque chrono s’arrête à la vraie fin, et le classement reste complet": (t) => {
      const p = t.partie(3, { dureeJeuMs: 90_000 });
      const fin = p.finJeuA;
      const classement = p.finir();
      const enJeu = p.vues.filter((v) => v.sousPhase === "jeu").map((v) => v.vue as V);
      expect(enJeu.some((v) => v.etape === "vote")).toBe(true);
      for (const v of enJeu) if (typeof v.finA === "number") expect(v.finA).toBeLessThanOrEqual(fin);
      expect(new Set(classement).size).toBe(3);
    },
    "coupée en pleine traversée, la traversée ne rapporte rien et le classement reste complet": (t) => {
      const p = t.partie(4);
      demasquer(p);
      const classement = p.couper();
      expect(new Set(classement).size).toBe(4);
      expect((vue(p, "tele").classement as V[]).map((c) => c.score)).toEqual([0, 0, 0, 0]);
      expect(vue(p, "tele").issue).toMatchObject({ gagnant: false });
    },
    "entraînement : une seule manche, courte, et rien ne compte": (t) => {
      const p = t.partie(4, { entrainement: true });
      expect(vue(p, "tele")).toMatchObject({ etape: "indices", numero: 1, manches: 1, essai: true });
      expect(vue(p, "j1").finA - p.maintenant).toBeLessThan(60_000);
      for (const id of p.joueurs) indice(p, id);
      jusqua(p, "vote");
      p.finir();
      const enJeu = p.vues.filter((v) => v.cible === "tele" && typeof (v.vue as V).numero === "number").map((v) => v.vue as V);
      expect(enJeu.at(-1)).toMatchObject({ etape: "bilan", essai: true });
      expect((enJeu.at(-1)?.points as V[]).every((x) => x.gain === 0)).toBe(true);
      expect(new Set(enJeu.map((v) => v.numero))).toEqual(new Set([1]));
    },
  },

  secret: {
    "pendant le vote, aucun téléphone ne dit qui est le passager": (t) => {
      const p = t.partie(4);
      tousIndices(p);
      const passager = p.reponse<string>();
      expect(passager).toBe(passagerDe(p));
      for (const id of p.joueurs.filter((x) => x !== passager)) {
        const { candidats, monVote, ...reste } = vue(p, id);
        expect(candidats.length + (monVote === null ? 1 : 0)).toBeGreaterThan(0);
        expect(JSON.stringify(reste)).not.toContain(`"${passager}"`);
        expect(reste.role).toBe("equipage");
      }
    },
    "pendant les indices, l’indice d’un joueur ne se voit nulle part ailleurs, ni le mot à la télé": async (t) => {
      const p = t.partie(3);
      const mot = motDe(p);
      expect(indice(p, "j1", "Ornithorynque")).toBeNull();
      for (const cible of ["tele", "j2", "j3"]) expect(JSON.stringify(vue(p, cible)).toLowerCase()).not.toContain("ornithorynque");
      expect((await p.ecran("tele")).toLowerCase()).not.toContain("ornithorynque");
      expect(JSON.stringify(vue(p, "tele")).toLowerCase()).not.toContain(mot.toLowerCase());
    },
  },

  rendu: {
    "télé en jeu : la consigne, qui a envoyé, puis les indices sur les étiquettes": async (t) => {
      const p = t.partie(3);
      expect(await p.ecran("tele")).toContain("Un indice en un mot");
      indice(p, "j1", "Boussole");
      expect(await p.ecran("tele")).toContain("a envoyé");
      indice(p, "j2");
      indice(p, "j3");
      jusqua(p, "vote");
      const ecran = await p.ecran("tele");
      expect(ecran).toContain("Qui est le passager clandestin");
      expect(ecran).toContain("Boussole");
    },
    "téléphone en jeu : le mot pour l’équipage, des idées pour le passager, puis l’indice envoyé": async (t) => {
      const p = t.partie(3);
      const passager = passagerDe(p);
      const equipier = p.joueurs.find((id) => id !== passager) as string;
      expect(await p.ecran(equipier)).toContain(motDe(p).toUpperCase());
      const ecranPassager = await p.ecran(passager);
      expect(ecranPassager).toContain("Tu es le passager clandestin");
      expect(ecranPassager).toContain("Idées");
      indice(p, equipier, "Boussole");
      expect(await p.ecran(equipier)).toContain("Indice envoyé");
    },
    "bilan puis résultats : le mot révélé, puis le rang et les points sur chaque téléphone": async (t) => {
      const p = t.partie(3);
      const { passager, mot } = demasquer(p);
      deviner(p, passager, mot);
      expect(await p.ecran("tele")).toContain(mot);
      expect(await p.ecran(passager)).toContain("+3");
      p.finir();
      expect(await p.ecran(passager)).toMatch(/Ton rang\n1/);
      expect(await p.ecran("tele")).toContain("3\u00a0points");
    },
  },
});

describe("passager clandestin : la durée tient dans tous les cas", () => {
  it("joueurs lents, muets, votes au hasard et seconds votes : la partie finit seule, sur un bilan, avant le garde-fou", () => {
    for (let i = 0; i < 40; i++) {
      const a = new Alea(i * 97 + 5);
      const p = new Partie(passagerClandestin, 4 + (i % 5), { graine: i + 1 });
      const prevu = new Map<string, number>();
      p.jusqua(() => {
        if (p.etat.sousPhase !== "jeu") return true;
        for (const id of p.joueurs) {
          const v = p.vue<VueTelephonePassagerClandestin>(id);
          const q = passagerClandestin.bot.question(v);
          if (!q) continue;
          // Chacun répond entre tout de suite et 70 s plus tard, ou jamais (une fois sur sept).
          if (!prevu.has(id + q)) prevu.set(id + q, a.suivant() < 0.15 ? Infinity : p.maintenant + a.entier(0, 70_000));
          if (p.maintenant < (prevu.get(id + q) as number)) continue;
          prevu.set(id + q, Infinity);
          if (v.etape === "indices") p.envoyer(id, { numero: v.numero, indice: "Zigzag" });
          else if (v.etape === "vote") p.envoyer(id, { numero: v.numero, vote: a.choisir(v.candidats.map((c) => c.joueurId)) });
          else if (v.etape === "chance") p.envoyer(id, { numero: v.numero, devine: a.suivant() < 0.3 ? p.reponse<string>() : "zzz" });
        }
        return p.etat.sousPhase !== "jeu";
      }, "la fin du jeu", () => 500);
      const enJeu = p.vues.filter((v) => v.cible === "tele" && v.sousPhase === "jeu").map((v) => v.vue as V);
      expect(enJeu.at(-1)?.etape, `graine ${i + 1}`).toBe("bilan");
      expect(Math.max(...enJeu.map((v) => v.numero as number))).toBeLessThanOrEqual(3);
      expect(p.temps).toBeLessThan(passagerClandestin.declaration.dureeJeuSecondes * 1000);
    }
  }, 120_000);
});
