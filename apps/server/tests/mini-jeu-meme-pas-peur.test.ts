// Créé par « npm run nouveau-mini-jeu » : tests du mini-jeu « Mème pas peur ».
// 1. Les essais rangés par famille (docs/mini-jeux/normes.md) ; le banc commun y ajoute conformité, bots, rythme, écrans.
// 2. Les fonctions pures et les données : catalogue de modèles, réserve de légendes, goûts des bots, nettoyage des textes.
import { existsSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  MEME_DOSSIER_IMAGES,
  MEME_RELANCES_MAX,
  MEME_TEXTE_MAX,
  MEME_ZONES_MAX,
  type MancheMeme,
  type VoteMeme,
  type VueTeleMemePasPeur,
  type VueTelephoneMemePasPeur,
} from "@blink/shared";
import { memePasPeur } from "../src/mini-jeux/meme-pas-peur.js";
import { interet } from "../src/mini-jeux/meme-pas-peur-bot.js";
import { IMAGES, PASSE_PARTOUT, THEMES } from "../src/mini-jeux/meme-pas-peur-contenu.js";
import { MODELES } from "../src/mini-jeux/meme-pas-peur-modeles.js";
import { nettoyerLegende } from "../src/mini-jeux/meme-pas-peur-texte.js";
import { verifierMiniJeu, type PartieEssai, type TableEssai } from "./conformite/verifier.js";

type Tele<E extends VueTeleMemePasPeur["etape"]> = Extract<VueTeleMemePasPeur, { etape: E }>;
type Tel<E extends VueTelephoneMemePasPeur["etape"]> = Extract<VueTelephoneMemePasPeur, { etape: E }>;

/** Des textes que la réserve ne contient pas, différents d’un joueur et d’une manche à l’autre. */
const blague = (id: string, manche: number, i = 0) => `Blague inédite ${"abcdefgh"[Number(id.slice(1)) - 1]}${manche}${i > 0 ? " et sa chute" : ""}`;
const manche = (p: PartieEssai, id = "j1") => p.vue<{ manche: MancheMeme }>(id).manche;

/** Ce joueur envoie un mème. */
function ecrire(p: PartieEssai, id: string, { choix = 0, textes, ...reste }: { choix?: number; textes?: string[]; secours?: boolean } = {}): string | null {
  return p.envoyer(id, { manche: manche(p, id).numero, choix, textes: textes ?? [blague(id, manche(p, id).numero)], ...reste });
}
/** Ce joueur demande un autre modèle. */
const relancer = (p: PartieEssai, id: string): string | null => p.envoyer(id, { manche: manche(p, id).numero, relance: p.vue<Tel<"ecriture">>(id).supports.length });
const voter = (p: PartieEssai, id: string, vote: VoteMeme): string | null => p.envoyer(id, { manche: manche(p, id).numero, passage: p.vue<{ passage: number }>(id).passage, vote });
const etape = (p: PartieEssai, cible = "j1") => p.vue<{ etape: string }>(cible).etape;
const jusquaVote = (p: PartieEssai): void => p.jusqua(() => etape(p) === "vote", "l’ouverture du vote");
const auteurDuPassage = (p: PartieEssai): string => p.joueurs.find((id) => p.vue<Tel<"vote">>(id).mien) as string;

/** Toute la table écrit ; puis, à chaque passage, `voteDe(votant, auteur)` décide. S’arrête à la manche suivante. */
function jouerManche(p: PartieEssai, voteDe: (votant: string, auteur: string) => VoteMeme | null): void {
  const numero = manche(p).numero;
  for (const id of p.joueurs) ecrire(p, id);
  for (let i = 0; i < p.n; i++) {
    jusquaVote(p);
    const auteur = auteurDuPassage(p);
    for (const id of p.joueurs) {
      const vote = voteDe(id, auteur);
      if (vote) voter(p, id, vote);
    }
    p.jusqua(() => etape(p) !== "vote", "la fin du vote");
  }
  p.jusqua(() => p.etat.sousPhase !== "jeu" || (etape(p) === "ecriture" && manche(p).numero !== numero), "la manche suivante");
}

/** Vues de la télé d’une étape, sans les répétitions. */
function vuesTele<E extends VueTeleMemePasPeur["etape"]>(p: PartieEssai, quoi: E, cle: (v: Tele<E>) => string): Tele<E>[] {
  const vues = new Map<string, Tele<E>>();
  for (const { cible, vue, sousPhase } of p.vues) if (cible === "tele" && sousPhase !== "intro" && (vue as VueTeleMemePasPeur).etape === quoi) vues.set(cle(vue as Tele<E>), vue as Tele<E>);
  return [...vues.values()];
}
const manchesJouees = (p: PartieEssai) => vuesTele(p, "ecriture", (v) => String(v.manche.numero)).map((v) => v.manche);
const passagesJoues = (p: PartieEssai) => vuesTele(p, "passage", (v) => `${v.manche.numero}/${v.passage}`);
/** Avance jusqu’à la manche de ce format, sans rien écrire. */
const jusquaFormat = (p: PartieEssai, format: MancheMeme["format"]): void => p.jusqua(() => etape(p) === "ecriture" && manche(p).format === format, `la manche « ${format} »`);

const bots = (t: TableEssai, n: number, graine: number) => {
  const p = t.partie(n, { humains: 0, graine });
  p.finir();
  return p;
};
/** Douze parties de bots par taille de table, toutes entre 300 et 390 secondes. */
const dureeTenue = (t: TableEssai, tailles: readonly number[]): void => {
  for (const n of tailles) {
    for (let graine = 1; graine <= 12; graine++) {
      const { temps } = bots(t, n, graine);
      expect(temps, `${n} joueurs, tirage ${graine}`).toBeGreaterThanOrEqual(300_000);
      expect(temps, `${n} joueurs, tirage ${graine}`).toBeLessThanOrEqual(390_000);
    }
  }
};

verifierMiniJeu<VueTelephoneMemePasPeur, undefined>(memePasPeur, {
  parfait({ vue, joueur }) {
    if (vue.etape === "ecriture") return vue.envoye ? null : { manche: vue.manche.numero, choix: 0, textes: [blague(joueur, vue.manche.numero)] };
    if (vue.etape === "vote") return vue.vote ? null : { manche: vue.manche.numero, passage: vue.passage, vote: vue.coeur ? "coeur" : "pour" };
    return null;
  },

  regle: {
    "chacun écrit, puis chaque mème passe une fois : lecture, vote, verdict avec l’auteur": (t) => {
      const p = t.partie(3);
      jouerManche(p, () => "pour");
      const passages = passagesJoues(p);
      expect(passages.map((v) => v.verdict?.auteurId).sort()).toEqual(["j1", "j2", "j3"]);
      for (const v of passages) expect(v.meme.textes[0]).toBe(blague(v.verdict!.auteurId, 1));
      const modes = p.vues.flatMap((v) => (v.cible === "tele" && (v.vue as Tele<"passage">).etape === "passage" ? [(v.vue as Tele<"passage">).mode] : []));
      expect(modes.filter((m, i) => m !== modes[i - 1]).slice(0, 6)).toEqual(["lecture", "vote", "verdict", "lecture", "vote", "verdict"]);
    },
    "les manches changent : au hasard, à thème, puis la finale, et chacun a toujours son propre modèle": (t) => {
      const p = t.partie(3);
      const formats: string[] = [];
      while (p.etat.sousPhase === "jeu") {
        formats.push(manche(p).format);
        if (manche(p).format === "theme") expect(THEMES.map((x) => x.titre)).toContain(manche(p).theme);
        expect(new Set(p.joueurs.map((id) => p.vue<Tel<"ecriture">>(id).supports[0]!.src)).size).toBe(3);
        jouerManche(p, () => "pour");
      }
      expect(formats.slice(0, 2)).toEqual(["hasard", "theme"]);
      expect(formats).toContain("finale");
      expect(manchesJouees(p).filter((m) => m.titre === "Finale")).toHaveLength(1);
    },
    "cinq autres modèles par manche, un par un, puis plus aucun": (t) => {
      const p = t.partie(3);
      for (let i = 0; i < MEME_RELANCES_MAX; i++) {
        const { supports, relances, prochain } = p.vue<Tel<"ecriture">>("j1");
        expect([supports.length, relances]).toEqual([i + 1, MEME_RELANCES_MAX - i]);
        expect(relancer(p, "j1")).toBeNull();
        // Celui que le téléphone avait déjà chargé.
        expect(p.vue<Tel<"ecriture">>("j1").supports.at(-1)!.src).toBe(prochain!.src);
      }
      expect(p.vue<Tel<"ecriture">>("j1")).toMatchObject({ relances: 0, prochain: null });
      expect(relancer(p, "j1")).toBe("Tu as déjà utilisé tes cinq relances.");
      expect(p.vue<Tel<"ecriture">>("j1").supports).toHaveLength(MEME_RELANCES_MAX + 1);
      expect(p.vue<Tel<"ecriture">>("j2")).toMatchObject({ relances: MEME_RELANCES_MAX });
      jouerManche(p, () => "pour");
      expect(p.vue<Tel<"ecriture">>("j1")).toMatchObject({ relances: MEME_RELANCES_MAX });
    },
    "à huit, toutes les relances utilisées à chaque manche : jamais deux fois le même modèle, jusqu’à la dernière manche": (t) => {
      for (const secours of [false, true]) {
        for (const graine of [1, 2, 3]) {
          const p = t.partie(8, { graine });
          const montres = new Set<string>();
          let manches = 0;
          // Une table qui ne vote pas et n’écrit que des mèmes très courts : le plus de manches possible.
          while (p.etat.sousPhase === "jeu") {
            for (const id of p.joueurs) for (let i = 0; i < MEME_RELANCES_MAX; i++) expect(relancer(p, id)).toBeNull();
            const vus = p.joueurs.flatMap((id) => p.vue<Tel<"ecriture">>(id).supports.map((x) => x.src));
            expect(new Set(vus).size, `manche ${manche(p).numero}`).toBe(8 * (MEME_RELANCES_MAX + 1));
            if (!secours) {
              for (const src of vus) expect(montres.has(src), src).toBe(false);
              expect(vus.every((src) => src.startsWith("https://i.imgflip.com/"))).toBe(true);
            }
            const numero = manche(p).numero;
            for (const [i, id] of p.joueurs.entries()) {
              const choix = i % (MEME_RELANCES_MAX + 1);
              montres.add(p.vue<Tel<"ecriture">>(id).supports[choix]!.src);
              expect(ecrire(p, id, { choix, secours, textes: ["Oui"] })).toBeNull();
            }
            manches++;
            p.jusqua(() => p.etat.sousPhase !== "jeu" || (etape(p) === "ecriture" && manche(p).numero !== numero), "la manche suivante");
          }
          expect(manches).toBeGreaterThanOrEqual(3);
        }
      }
    },
    "on peut changer de modèle, puis revenir à un modèle déjà vu après l’envoi": (t) => {
      const p = t.partie(3);
      relancer(p, "j1");
      relancer(p, "j1");
      const { supports } = p.vue<Tel<"ecriture">>("j1");
      expect(new Set(supports.map((s) => s.src)).size).toBe(3);
      expect(ecrire(p, "j1", { choix: 2 })).toBeNull();
      expect(p.vue<Tel<"ecriture">>("j1").envoye).toMatchObject({ choix: 2 });
      expect(ecrire(p, "j1", { choix: 1, textes: ["Finalement celui-là"] })).toBeNull();
      ecrire(p, "j2");
      ecrire(p, "j3");
      const sien = Array.from({ length: 3 }, () => {
        jusquaVote(p);
        const v = p.vue<Tele<"passage">>("tele");
        const a = auteurDuPassage(p);
        p.finDeQuestion("j1");
        return [a, v.meme] as const;
      }).find(([a]) => a === "j1")![1];
      expect(sien.support.src).toBe(supports[1]!.src);
      expect(sien.textes[0]).toBe("Finalement celui-là");
    },
    "un modèle passé à la télé ne revient pas de la partie, et plus de six mèmes sur dix sont animés": (t) => {
      const animes: boolean[] = [];
      let relances = 0;
      for (const graine of [1, 2, 3, 4, 5, 6]) {
        const p = bots(t, 8, graine);
        const montres = passagesJoues(p).map((v) => v.meme.support.src);
        expect(new Set(montres).size).toBe(montres.length);
        for (const { cible, vue } of p.vues) if (cible !== "tele" && (vue as Tel<"ecriture">).etape === "ecriture") relances = Math.max(relances, (vue as Tel<"ecriture">).supports.length - 1);
        animes.push(...passagesJoues(p).map((v) => v.meme.support.anime));
      }
      expect(animes.filter(Boolean).length / animes.length).toBeGreaterThan(0.6);
      // Les bots changent parfois de modèle, comme des joueurs.
      expect(relances).toBeGreaterThan(0);
    },
    "le podium montre les meilleurs mèmes, du troisième au premier": (t) => {
      const p = t.partie(3);
      p.finir();
      const q = bots(t, 5, 4);
      const podium = vuesTele(q, "podium", (v) => String(v.rang));
      expect(podium.map((v) => v.rang)).toEqual([3, 2, 1]);
      const tous = passagesJoues(q).map((v) => v.verdict!.points).sort((a, b) => b - a);
      expect(podium.map((v) => v.meme.points)).toEqual([tous[2], tous[1], tous[0]]);
      expect(q.vue<Tele<"resultats">>("tele").meilleur).toEqual(podium[2]!.meme);
      expect(vuesTele(p, "podium", (v) => String(v.rang))).toHaveLength(0);
    },
  },

  score: {
    "tout le monde aime : 1000 ; un « contre » efface un « pour », un « bof » ne donne rien, et 0 au pire": (t) => {
      const p = t.partie(4);
      // Trois votants par mème. j1 : 3 pour. j2 : 2 pour, 1 contre. j3 : 1 pour, 2 bof. j4 : 3 contre.
      const votes: Record<string, VoteMeme[]> = { j1: ["pour", "pour", "pour"], j2: ["pour", "pour", "contre"], j3: ["pour", "bof", "bof"], j4: ["contre", "contre", "contre"] };
      jouerManche(p, (votant, auteur) => (votant === auteur ? "contre" : votes[auteur]![p.joueurs.filter((id) => id !== auteur).indexOf(votant)]!));
      const attendu = { j1: 1000, j2: 330, j3: 330, j4: 0 };
      expect(Object.fromEntries(passagesJoues(p).map((v) => [v.verdict!.auteurId, v.verdict!.points]))).toEqual(attendu);
      expect(Object.fromEntries(p.vue<Tele<"ecriture">>("tele").joueurs.map((j) => [j.joueurId, j.total]))).toEqual(attendu);
      expect(p.couper()[0]).toBe("j1");
      expect(p.classement.at(-1)).toBe("j4");
      expect(p.vue<Tele<"resultats">>("tele").classement.map((c) => c.score)).toEqual([1000, 330, 330, 0]);
    },
    "le coup de cœur ajoute 10 points au mème, et la moitié du tout à qui le donne": (t) => {
      const p = t.partie(3);
      jouerManche(p, (votant, auteur) => (votant === auteur ? null : votant === "j1" && auteur === "j2" ? "coeur" : auteur === "j2" ? "pour" : "bof"));
      expect(p.vue<Tele<"ecriture">>("tele").joueurs).toEqual([
        { joueurId: "j1", pret: false, total: 505 },
        { joueurId: "j2", pret: false, total: 1010 },
        { joueurId: "j3", pret: false, total: 0 },
      ]);
      p.couper();
      expect(p.vue<Tele<"resultats">>("tele").classement[0]).toEqual({ joueurId: "j2", score: 1010, memes: 1, coeurs: 1 });
    },
    "un coup de cœur mal placé ne rapporte rien, et ne coûte rien": (t) => {
      const p = t.partie(4);
      jouerManche(p, (votant, auteur) => (votant === auteur ? null : auteur !== "j4" ? "bof" : votant === "j1" ? "coeur" : "contre"));
      // (1 − 2) / 3 × 1000, plus 10 pour le cœur : sous 0, donc 0.
      const v = passagesJoues(p).find((x) => x.verdict?.auteurId === "j4")!;
      expect(v.verdict!.points).toBe(0);
      expect(p.vue<Tele<"ecriture">>("tele").joueurs.map((j) => j.total)).toEqual([0, 0, 0, 0]);
      p.couper();
      expect(p.vue<Tele<"resultats">>("tele").classement.map((c) => c.score)).toEqual([0, 0, 0, 0]);
    },
    "personne ne perd de points : un total gagné reste, même quand toute la table vote contre, finale comprise": (t) => {
      const p = t.partie(4);
      // Première manche : j1 plaît à tous, et j2 lui donne son coup de cœur.
      jouerManche(p, (votant, auteur) => (votant === auteur ? null : auteur !== "j1" ? "bof" : votant === "j2" ? "coeur" : "pour"));
      const acquis = { j1: 1010, j2: 505, j3: 0, j4: 0 };
      const totaux = () => Object.fromEntries(p.vue<Tele<"ecriture">>("tele").joueurs.map((j) => [j.joueurId, j.total]));
      expect(totaux()).toEqual(acquis);
      // Ensuite, que des « contre », avec des coups de cœur perdus d’avance.
      for (let i = 0; i < 12 && p.etat.sousPhase === "jeu" && etape(p) === "ecriture"; i++) {
        expect(totaux()).toEqual(acquis);
        jouerManche(p, (votant, auteur) => (votant === auteur ? null : votant === "j3" && auteur === "j4" ? "coeur" : "contre"));
      }
      p.finir();
      expect(manchesJouees(p).some((m) => m.format === "finale")).toBe(true);
      expect(Object.fromEntries(p.vue<Tele<"resultats">>("tele").classement.map((c) => [c.joueurId, c.score]))).toEqual(acquis);
    },
    "avec des bots, aucun écran ne montre un nombre sous 0": (t) => {
      for (const n of [3, 5, 8]) {
        for (let graine = 1; graine <= 3; graine++) {
          const p = bots(t, n, graine);
          for (const { cible, vue } of p.vues) expect(JSON.stringify(vue), `${n} joueurs, tirage ${graine}, ${cible}`).not.toMatch(/"(points|gain|total|score)":-/);
        }
      }
    },
    "la finale compte double": (t) => {
      const p = t.partie(3);
      jusquaFormat(p, "finale");
      jouerManche(p, (votant, auteur) => (votant === auteur ? null : auteur === "j3" ? "pour" : "bof"));
      expect(passagesJoues(p).find((v) => v.verdict?.auteurId === "j3")!.verdict!.points).toBe(2000);
      if (p.etat.sousPhase === "jeu") p.couper();
      expect(p.classement[0]).toBe("j3");
      expect(p.vue("j3")).toMatchObject({ rang: 1, score: 2000 });
    },
  },

  departage: {
    "à égalité, le plus de coups de cœur reçus passe devant": (t) => {
      const p = t.partie(5);
      // Mème de j1 : deux cœurs, deux contre, 20 points, dont la moitié à j2 et à j3. Mème de j4 : un cœur, un contre, 10 points.
      const votes: Record<string, Record<string, VoteMeme>> = { j1: { j2: "coeur", j3: "coeur", j4: "contre", j5: "contre" }, j4: { j5: "coeur", j1: "contre" } };
      jouerManche(p, (votant, auteur) => (votant === auteur ? null : (votes[auteur]?.[votant] ?? "bof")));
      expect(p.vue<Tele<"ecriture">>("tele").joueurs.map((j) => j.total)).toEqual([20, 10, 10, 10, 5]);
      // j2, j3 et j4 ont 10 points : seul j4 a reçu un coup de cœur.
      expect(p.couper().slice(0, 2)).toEqual(["j1", "j4"]);
      expect(p.classement.at(-1)).toBe("j5");
      expect(p.vue<Tele<"resultats">>("tele").issue.departage).toContain("coups de cœur");
    },
    "à égalité sans cœur, le plus rapide à écrire passe devant": (t) => {
      const p = t.partie(3);
      ecrire(p, "j3");
      p.avancer(5_000);
      ecrire(p, "j1");
      p.avancer(5_000);
      ecrire(p, "j2");
      expect(p.couper()).toEqual(["j3", "j1", "j2"]);
    },
  },

  messages: {
    "un mème sans texte est refusé avec ce qu’il faut faire": (t) => {
      const p = t.partie(3);
      for (const textes of [[], [""], ["   ", " \u200b "], ["\u0000\u0007"]]) expect(ecrire(p, "j1", { textes })).toBe("Écris quelque chose avant d’envoyer.");
      expect(p.vue<Tel<"ecriture">>("j1").envoye).toBeNull();
      expect(ecrire(p, "j1", { textes: ["", "Seulement en bas"] })).toBeNull();
      expect(p.vue<Tel<"ecriture">>("j1").envoye?.textes).toEqual(["", "Seulement en bas"]);
    },
    "un texte trop long, un modèle ou une zone qui n’existe pas : refusés": (t) => {
      const p = t.partie(3);
      const { zones } = p.vue<Tel<"ecriture">>("j1").supports[0]!;
      expect(ecrire(p, "j1", { textes: ["x".repeat(zones[0]!.max)] })).toBeNull();
      expect(ecrire(p, "j1", { textes: ["x".repeat(MEME_TEXTE_MAX + 1)] })).toBe("Message invalide.");
      expect(ecrire(p, "j1", { choix: MEME_RELANCES_MAX + 1 })).toBe("Message invalide.");
      expect(ecrire(p, "j1", { textes: Array.from({ length: MEME_ZONES_MAX + 1 }, () => "a") })).toBe("Message invalide.");
      expect(ecrire(p, "j1", { choix: 1 })).toBe("Ce modèle n’existe pas.");
    },
    "un double appui sur « Autre mème » ne coûte qu’une relance, et la relance se ferme avec l’écriture": (t) => {
      const p = t.partie(3);
      for (let i = 0; i < 2; i++) expect(p.envoyer("j1", { manche: 1, relance: 1 })).toBeNull();
      expect(p.vue<Tel<"ecriture">>("j1").supports).toHaveLength(2);
      for (const id of p.joueurs) ecrire(p, id);
      expect(p.envoyer("j1", { manche: 1, relance: 2 })).toBe("Trop tard, la partie a avancé.");
    },
    "le téléphone retrouve son texte tel que tapé, la télé le reçoit avec sa typographie": (t) => {
      const p = t.partie(3);
      for (const textes of [["« Ah non! »"], ["« Ah non ! »"]]) {
        expect(ecrire(p, "j1", { textes })).toBeNull();
        expect(p.vue<Tel<"ecriture">>("j1").envoye?.textes).toEqual([textes[0], ""]);
      }
      p.jusqua(() => etape(p) === "lecture", "la lecture");
      expect(p.vue<Tele<"passage">>("tele").meme.textes[0]).toBe("«\u00a0Ah non\u00a0!\u00a0»");
    },
    "un seul coup de cœur par manche, jamais pour soi": (t) => {
      const p = t.partie(3);
      for (const id of p.joueurs) ecrire(p, id);
      let donne = false;
      for (let i = 0; i < 3; i++) {
        jusquaVote(p);
        const v = p.vue<Tel<"vote">>("j1");
        if (v.mien) expect(voter(p, "j1", "coeur")).toBe("Pas de coup de cœur pour toi-même.");
        else if (!donne) donne = voter(p, "j1", "coeur") === null;
        else {
          expect(v.coeur).toBe(false);
          expect(voter(p, "j1", "coeur")).toBe("Ton coup de cœur de cette manche est déjà donné.");
          expect(voter(p, "j1", "pour")).toBeNull();
        }
        p.finDeQuestion("j2");
      }
      expect(donne).toBe(true);
    },
    "voter pendant la lecture, ou écrire après la fin : refusé avec la raison": (t) => {
      const p = t.partie(3);
      for (const id of p.joueurs) ecrire(p, id);
      expect(etape(p)).toBe("lecture");
      expect(voter(p, "j1", "pour")).toBe("Regarde la télé\u00a0: le vote ouvre juste après.");
      expect(p.envoyer("j1", { manche: 1, choix: 0, textes: ["Trop tard"] })).toBe("Trop tard, la partie a avancé.");
      jusquaVote(p);
      expect(p.envoyer("j1", { manche: 1, passage: 2, vote: "pour" })).toBe("Trop tard, la partie a avancé.");
    },
    "un message mal formé est refusé": (t) => {
      const p = t.partie(3);
      for (const m of [null, "coucou", { manche: 1 }, { manche: 1, choix: 0, textes: "a" }, { manche: 1, choix: 0, textes: [3] }, { manche: 1, passage: 0, vote: "bravo" }, { manche: 1, choix: 0, textes: ["a"], auteur: "j2" }]) {
        expect(p.envoyer("j1", m)).toBe("Message invalide.");
      }
    },
  },

  bots: {
    "un bot écrit une légende de la réserve, prévue pour son modèle ou son thème, et qui tient dans les zones": (t) => {
      const cle = (l: readonly string[]) => l.filter(Boolean).join(" ");
      const passePartout = new Set(PASSE_PARTOUT.map(cle));
      const propres = new Map([...MODELES, ...IMAGES].map((m) => [m.id, new Set(m.legendes.map(cle))]));
      const themes = new Map(THEMES.map((x) => [x.titre, new Set(x.legendes.map(cle))]));
      let adaptees = 0;
      let total = 0;
      for (const graine of [1, 2, 3, 4]) {
        for (const v of passagesJoues(bots(t, 6, graine))) {
          const texte = cle(v.meme.textes);
          const adaptee = propres.get(v.meme.support.id)!.has(texte) || themes.get(v.manche.theme ?? "")?.has(texte) === true;
          expect(adaptee || passePartout.has(texte), texte).toBe(true);
          v.meme.support.zones.forEach((z, i) => expect(v.meme.textes[i]!.length).toBeLessThanOrEqual(z.max));
          if (adaptee) adaptees++;
          total++;
        }
      }
      expect(total).toBeGreaterThan(60);
      expect(adaptees / total).toBeGreaterThan(0.6);
    },
    "à table égale, deux bots n’écrivent jamais la même chose dans une manche, et leurs votes varient": (t) => {
      const votes: Record<string, number> = {};
      for (let graine = 1; graine <= 24; graine++) {
        const parManche = new Map<number, string[]>();
        for (const v of passagesJoues(bots(t, 8, graine))) {
          // Sans les zones vides : la même blague sur deux modèles différents reste la même blague.
          parManche.set(v.manche.numero, [...(parManche.get(v.manche.numero) ?? []), v.meme.textes.filter(Boolean).join(" ")]);
          for (const x of v.verdict!.votes) votes[x.vote] = (votes[x.vote] ?? 0) + 1;
        }
        for (const textes of parManche.values()) expect(textes.filter((x, i) => textes.indexOf(x) !== i), `tirage ${graine}`).toEqual([]);
      }
      const somme = Object.values(votes).reduce((a, b) => a + b, 0);
      for (const v of ["coeur", "pour", "bof", "contre"]) expect(votes[v]! / somme, v).toBeGreaterThan(0.03);
    },
  },

  absences: {
    "le dernier à écrire s’en va : les mèmes passent aussitôt": (t) => {
      const p = t.partie(4);
      for (const id of ["j1", "j2", "j3"]) ecrire(p, id);
      expect(etape(p, "tele")).toBe("ecriture");
      p.deconnecter("j4");
      expect(p.vue("tele")).toMatchObject({ etape: "passage", passages: 3 });
    },
    "un votant s’en va : le vote n’attend plus que les présents": (t) => {
      const p = t.partie(4);
      for (const id of p.joueurs) ecrire(p, id);
      jusquaVote(p);
      const auteur = auteurDuPassage(p);
      const [parti, ...restent] = p.joueurs.filter((id) => id !== auteur);
      voter(p, auteur, "pour");
      for (const id of restent) voter(p, id, "pour");
      const debut = p.maintenant;
      p.deconnecter(parti!);
      p.jusqua(() => p.vue<Tele<"passage">>("tele").mode === "verdict", "le verdict");
      expect(p.maintenant - debut).toBeLessThanOrEqual(2_100);
      expect(p.vue<Tele<"passage">>("tele").verdict!.votes).toHaveLength(2);
    },
    "le mème d’un joueur parti passe quand même": (t) => {
      const p = t.partie(4);
      ecrire(p, "j4");
      p.deconnecter("j4");
      for (const id of ["j1", "j2", "j3"]) ecrire(p, id);
      expect(p.vue("tele")).toMatchObject({ etape: "passage", passages: 4 });
    },
  },

  reconnexion: {
    "revenu pendant l’écriture, on retrouve ses modèles et son mème envoyé": (t) => {
      const p = t.partie(4);
      relancer(p, "j2");
      const avant = p.vue<Tel<"ecriture">>("j2").supports;
      ecrire(p, "j2", { choix: 1 });
      p.deconnecter("j2");
      p.avancer(2_000);
      p.reconnecter("j2");
      expect(p.vue<Tel<"ecriture">>("j2")).toMatchObject({ supports: avant, envoye: { choix: 1, textes: [blague("j2", 1), ""] } });
      expect(ecrire(p, "j2", { textes: ["Mieux que tout à l’heure"] })).toBeNull();
    },
    "revenu pendant le vote, on vote pour le mème affiché": (t) => {
      const p = t.partie(4);
      p.deconnecter("j3");
      for (const id of ["j1", "j2", "j4"]) ecrire(p, id);
      jusquaVote(p);
      p.reconnecter("j3");
      expect(p.vue<Tel<"vote">>("j3")).toMatchObject({ etape: "vote", passage: 0, mien: false });
      expect(voter(p, "j3", "pour")).toBeNull();
      p.jusqua(() => etape(p) === "verdict", "le verdict");
      expect(p.vue<Tele<"passage">>("tele").verdict!.votes).toContainEqual({ joueurId: "j3", vote: "pour" });
    },
  },

  bornes: {
    "à 3 joueurs, trois mèmes par manche et trois rangs": (t) => {
      const p = t.partie(3);
      expect(p.vue<Tele<"ecriture">>("tele").joueurs).toHaveLength(3);
      jouerManche(p, (votant, auteur) => (votant === auteur ? null : auteur === "j3" ? "pour" : "bof"));
      expect(passagesJoues(p)).toHaveLength(3);
      expect(p.couper()).toHaveLength(3);
      expect(p.classement[0]).toBe("j3");
    },
    "à 8 joueurs, l’écriture attend le huitième et ses points comptent": (t) => {
      const p = t.partie(8);
      for (const id of p.joueurs.slice(0, 7)) ecrire(p, id);
      expect(etape(p, "tele")).toBe("ecriture");
      expect(p.vue<Tel<"ecriture">>("j8").dernier).toBe(true);
      ecrire(p, "j8");
      expect(p.vue("tele")).toMatchObject({ etape: "passage", passages: 8 });
      for (let i = 0; i < 8; i++) {
        jusquaVote(p);
        const auteur = auteurDuPassage(p);
        for (const id of p.joueurs) voter(p, id, auteur === "j8" ? "pour" : "bof");
        p.finDeQuestion("j1");
      }
      expect(p.couper()).toHaveLength(8);
      expect(p.classement[0]).toBe("j8");
    },
  },

  temps: {
    "personne n’écrit : la partie change de modèles, dure ses 5 minutes et se termine à temps": (t) => {
      for (const n of [3, 8]) {
        const p = t.partie(n);
        const finJeuA = p.finJeuA;
        p.finir();
        expect(p.temps).toBeGreaterThanOrEqual(300_000);
        expect(p.maintenant).toBeLessThan(finJeuA);
        expect(manchesJouees(p).length).toBeGreaterThanOrEqual(4);
        expect(passagesJoues(p)).toHaveLength(0);
      }
    },
    "l’écriture dure une minute au plus, finale comprise": (t) => {
      const p = t.partie(3);
      const v = p.vue<Tel<"ecriture">>("j1");
      expect(v.finA - p.maintenant).toBe(60_000);
      expect(p.vue<Tele<"ecriture">>("tele").finA).toBe(v.finA);
      jusquaFormat(p, "finale");
      expect(p.vue<Tel<"ecriture">>("j1").dureeMs).toBeLessThanOrEqual(60_000);
    },
    "le dernier à écrire a 20 s, et personne ne l’attend plus longtemps": (t) => {
      const p = t.partie(3);
      ecrire(p, "j1");
      ecrire(p, "j2");
      expect(p.vue<Tel<"ecriture">>("j3")).toMatchObject({ dernier: true, dureeMs: 20_000 });
      p.jusqua(() => etape(p) === "lecture", "la lecture");
      expect(p.temps).toBeGreaterThanOrEqual(20_000);
      expect(p.temps).toBeLessThanOrEqual(20_200);
    },
    // Soixante parties en deux essais : les parties à 6 et 8 pèsent autant que les autres réunies.
    "avec des bots, à 3, 4 et 5 : entre 300 et 390 secondes": (t) => dureeTenue(t, [3, 4, 5]),
    "avec des bots, à 6 et 8 : entre 300 et 390 secondes": (t) => dureeTenue(t, [6, 8]),
    "phase raccourcie par le moteur : la finale a lieu et la partie se termine à temps": (t) => {
      for (const dureeJeuMs of [60_000, 120_000]) {
        for (const graine of [1, 2, 3]) {
          const p = t.partie(3, { dureeJeuMs, humains: 0, graine });
          const finJeuA = p.finJeuA;
          p.finir();
          // Avant l’heure, d’elle-même : le moteur n’a pas eu à couper au milieu du podium.
          expect(p.maintenant).toBeLessThan(finJeuA);
          expect(manchesJouees(p).some((m) => m.format === "finale")).toBe(true);
        }
      }
    },
  },

  secret: {
    "pendant l’écriture, ni la télé ni les autres ne reçoivent le texte": (t) => {
      const p = t.partie(3);
      ecrire(p, "j1");
      for (const cible of ["tele", "j2", "j3"]) expect(JSON.stringify(p.vue(cible)), cible).not.toContain("Blague");
      expect(p.vue<Tele<"ecriture">>("tele").joueurs[0]).toMatchObject({ joueurId: "j1", pret: true });
    },
    "avant le verdict, rien ne dit de qui est le mème ni qui a voté quoi": (t) => {
      const p = t.partie(4);
      for (const id of p.joueurs) ecrire(p, id, { textes: ["La même phrase pour tous"] });
      jusquaVote(p);
      const auteur = auteurDuPassage(p);
      for (const id of p.joueurs.slice(0, 2)) voter(p, id, "contre");
      const tele = p.vue<Tele<"passage">>("tele");
      expect(tele).toMatchObject({ mode: "vote", votes: 2, attendus: 4, verdict: null });
      for (const cible of ["tele", ...p.joueurs]) {
        const vue = JSON.stringify(p.vue(cible));
        for (const id of p.joueurs) expect(vue).not.toContain(`"${id}"`);
        if (cible === "tele" || !p.joueurs.slice(0, 2).includes(cible)) expect(vue).not.toContain("contre");
      }
      expect(p.vue<Tel<"vote">>(auteur).mien).toBe(true);
    },
  },

  rendu: {
    "télé en écriture : la consigne, un mème, et qui a fini": async (t) => {
      const p = t.partie(3);
      ecrire(p, "j2");
      const ecran = await p.ecran("tele");
      expect(ecran).toContain("Fais rire la table");
      expect(ecran).toContain("Un exemple. Le tien est sur ton téléphone.");
      expect(ecran).toContain("Images\u00a0: imgflip.com");
      expect(ecran.match(/écrit/g)).toHaveLength(2);
      expect(ecran.match(/prêt/g)).toHaveLength(1);
    },
    "télé au passage : le texte du joueur, puis son nom et ses points au verdict": async (t) => {
      const p = t.partie(3);
      for (const id of p.joueurs) ecrire(p, id, { textes: ["Un <b>texte</b> & sa suite", "😂🎉"] });
      jusquaVote(p);
      const vote = await p.ecran("tele");
      expect(vote).toContain("sa suite");
      expect(vote).toContain("0\u00a0vote sur 3");
      const auteur = auteurDuPassage(p);
      const pseudo = p.etat.joueurs.find((j) => j.id === auteur)!.pseudo;
      expect(vote).not.toContain(pseudo);
      for (const id of p.joueurs) voter(p, id, "pour");
      p.jusqua(() => etape(p) === "verdict", "le verdict");
      const verdict = await p.ecran("tele");
      expect(verdict).toContain(pseudo);
      expect(verdict).toContain("+1\u00a0000");
      expect(await p.ecran(auteur)).toContain("+1\u00a0000");
    },
    "téléphone : écrire, changer de modèle, envoyer, puis voter à quatre boutons": async (t) => {
      const p = t.partie(3);
      const avant = await p.ecran("j1");
      for (const texte of ["Autre mème", "encore 5", "imgflip.com"]) expect(avant).toContain(texte);
      for (let i = 0; i < MEME_RELANCES_MAX; i++) relancer(p, "j1");
      const apres = await p.ecran("j1");
      expect(apres).toContain("les revoir");
      expect(apres).not.toContain("encore");
      ecrire(p, "j1");
      expect(await p.ecran("j1")).toContain("Envoyé");
      ecrire(p, "j2");
      expect(await p.ecran("j3")).toContain("La table n’attend plus que toi.");
      ecrire(p, "j3");
      jusquaVote(p);
      const vote = await p.ecran(p.joueurs.find((id) => id !== auteurDuPassage(p))!);
      for (const texte of ["Coup de cœur", "Pour", "Bof", "Contre"]) expect(vote).toContain(texte);
    },
    "résultats : le meilleur mème, son auteur, et le classement": async (t) => {
      const p = t.partie(3);
      jouerManche(p, (votant, auteur) => (votant === auteur ? null : auteur === "j2" ? "pour" : "bof"));
      p.couper();
      const ecran = await p.ecran("tele");
      expect(ecran).toContain("Le mème de la partie");
      expect(ecran).toContain(blague("j2", 1));
      expect(ecran).toContain("1\u00a0000");
      expect(await p.ecran("j2")).toContain("1\u00a0000");
    },
  },
});

describe("mème pas peur : sans Internet", () => {
  it("quand tous les téléphones signalent un modèle absent, la suite se joue avec les images du jeu", async () => {
    const { PartieEssai } = await import("./conformite/partie-essai.js");
    const p = new PartieEssai(memePasPeur, 3);
    const { secours } = p.vue<Tel<"ecriture">>("j1").supports[0]!;
    for (const id of p.joueurs) ecrire(p, id, { secours: true, textes: ["En haut", "En bas"] });
    const premier = p.vue<Tele<"passage">>("tele").meme.support;
    expect(premier).toMatchObject({ anime: false, credit: null, secours: null, largeur: 1200, hauteur: 800 });
    p.jusqua(() => etape(p) === "ecriture" && manche(p).numero === 2, "la deuxième manche");
    for (const id of p.joueurs) for (const s of p.vue<Tel<"ecriture">>(id).supports) expect(s).toMatchObject({ credit: null, anime: false });
    expect(secours!.src.startsWith(`${MEME_DOSSIER_IMAGES}/`)).toBe(true);
    for (const id of p.joueurs) ecrire(p, id, { secours: false });
    p.jusqua(() => etape(p) === "ecriture" && manche(p).numero === 3, "la troisième manche");
    expect(p.vue<Tel<"ecriture">>("j1").supports[0]!.credit).toBe("imgflip.com");
  });

  it("un seul téléphone sans modèle : les autres gardent les leurs", async () => {
    const { PartieEssai } = await import("./conformite/partie-essai.js");
    const p = new PartieEssai(memePasPeur, 3);
    ecrire(p, "j1", { secours: true });
    for (const id of ["j2", "j3"]) ecrire(p, id, { secours: false });
    p.jusqua(() => etape(p) === "ecriture" && manche(p).numero === 2, "la deuxième manche");
    expect(passagesJoues(p).filter((v) => v.meme.support.credit === null)).toHaveLength(1);
    expect(p.vue<Tel<"ecriture">>("j1").supports[0]!.credit).toBe("imgflip.com");
  });
});

describe("mème pas peur : catalogue et réserve", () => {
  const toutes: { ou: string; legende: readonly string[]; max: readonly number[] }[] = [
    ...MODELES.flatMap((m) => m.legendes.map((legende) => ({ ou: m.nom, legende, max: m.zones?.map((z) => z.max) ?? (m.largeur / m.hauteur < 0.8 ? [45, 45] : [60, 60]) }))),
    ...IMAGES.flatMap((i) => i.legendes.map((legende) => ({ ou: i.id, legende, max: [60, 60] }))),
    ...THEMES.flatMap((x) => x.legendes.map((legende) => ({ ou: x.titre, legende, max: [60, 60] }))),
    ...PASSE_PARTOUT.map((legende) => ({ ou: "passe-partout", legende, max: [60, 60] })),
  ];

  it("de quoi jouer sans revoir un modèle, animés en majorité, sans doublon", () => {
    expect(MODELES.length).toBeGreaterThanOrEqual(110);
    expect(MODELES.filter((m) => m.fichier.endsWith(".mp4")).length / MODELES.length).toBeGreaterThan(0.5);
    expect(new Set(MODELES.map((m) => m.id)).size).toBe(MODELES.length);
    expect(new Set(MODELES.map((m) => m.fichier)).size).toBe(MODELES.length);
    for (const m of MODELES) {
      expect(m.fichier).toMatch(/^[a-z0-9]+\.(mp4|jpg|png)$/);
      expect(m.alt.length).toBeGreaterThan(12);
      expect(m.legendes.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("chaque zone reste dans l’image, et deux zones d’un modèle ne se couvrent pas", () => {
    for (const { nom, zones = [] } of MODELES) {
      expect(zones.length, nom).toBeLessThanOrEqual(MEME_ZONES_MAX);
      for (const [i, a] of zones.entries()) {
        expect(a.x + a.l, `${nom}, ${a.nom}`).toBeLessThanOrEqual(100);
        expect(a.y + a.h, `${nom}, ${a.nom}`).toBeLessThanOrEqual(101);
        for (const b of zones.slice(i + 1)) {
          const largeur = Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x);
          const hauteur = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
          expect(Math.min(largeur, hauteur), `${nom} : « ${a.nom} » et « ${b.nom} »`).toBeLessThanOrEqual(0);
        }
      }
    }
  });

  it("chaque légende tient dans ses zones, typographie comprise", () => {
    expect(toutes.length).toBeGreaterThan(700);
    for (const { ou, legende, max } of toutes) {
      expect(legende.length, ou).toBeLessThanOrEqual(max.length);
      legende.forEach((texte, i) => {
        expect(texte.length, `${ou} : ${texte}`).toBeLessThanOrEqual(max[i]!);
        expect(nettoyerLegende(texte), `${ou} : ${texte}`).toBe(texte);
        expect(texte, ou).not.toMatch(/'| [?!:;»]|« |\s$/);
      });
    }
  });

  it("chaque image de secours existe, sous 100 Ko, sans fichier en trop", () => {
    const dossier = new URL(`../../web/public${MEME_DOSSIER_IMAGES}/`, import.meta.url);
    for (const { id } of IMAGES) {
      const fichier = new URL(`${id}.webp`, dossier);
      expect(existsSync(fichier), id).toBe(true);
      expect(statSync(fichier).size, id).toBeLessThanOrEqual(100 * 1024);
    }
    expect(readdirSync(dossier).sort()).toEqual(IMAGES.map((i) => `${i.id}.webp`).sort());
    expect(IMAGES.length).toBe(60);
  });
});

describe("mème pas peur : textes et goûts des bots", () => {
  it("nettoie un texte libre sans le défigurer", () => {
    expect(nettoyerLegende("  Bonjour\n  la   compagnie  ")).toBe("Bonjour la compagnie");
    expect(nettoyerLegende("Ça va\u202E ?")).not.toContain("\u202E");
    expect(nettoyerLegende("👨‍👩‍👧 en route")).toBe("👨‍👩‍👧 en route");
    expect(nettoyerLegende("\u200b \u0007")).toBeNull();
  });

  it("un texte tapé par un humain amuse plus qu’une légende de la réserve, et bien plus qu’un clavier écrasé", () => {
    const reserve = interet(PASSE_PARTOUT[0]!, "Un chat regarde la mer");
    expect(interet(["Moi quand le chat a faim"], "Un chat regarde la mer")).toBeGreaterThan(reserve + 0.15);
    expect(interet(["aaaaaaaaaaaa"], "")).toBeLessThan(reserve - 0.1);
    expect(interet(["", "xkcd qwrtz"], "")).toBeLessThan(reserve - 0.1);
  });
});

