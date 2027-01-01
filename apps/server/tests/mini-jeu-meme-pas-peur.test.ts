// Créé par « npm run nouveau-mini-jeu » : tests du mini-jeu « Mème pas peur ».
// 1. Les essais rangés par famille (docs/mini-jeux/normes.md) ; le banc commun y ajoute conformité, bots, rythme, écrans.
// 2. Les souvenirs, puis les fonctions pures et les données : catalogue de modèles, réserve de légendes, goûts des bots, textes.
import { existsSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  lireSouvenirMeme,
  MEME_DOSSIER_IMAGES,
  MEME_RELANCES_MAX,
  MEME_TEXTE_MAX,
  MEME_ZONES_MAX,
  modeleDuMeme,
  type MancheMeme,
  type VoteMeme,
  type VueTeleMemePasPeur,
  type VueTelephoneMemePasPeur,
} from "@blink/shared";
import type { ResultatMiniJeu } from "../src/mini-jeux/contrat.js";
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
function ecrire(p: PartieEssai, id: string, { choix = 0, textes, ...reste }: { choix?: number; textes?: string[]; secours?: boolean; brouillon?: true } = {}): string | null {
  return p.envoyer(id, { manche: manche(p, id).numero, choix, textes: textes ?? [blague(id, manche(p, id).numero)], ...reste });
}
/** Ce joueur demande un autre modèle. */
const relancer = (p: PartieEssai, id: string): string | null => p.envoyer(id, { manche: manche(p, id).numero, relance: p.vue<Tel<"ecriture">>(id).supports.length });
const voter = (p: PartieEssai, id: string, vote: VoteMeme): string | null => p.envoyer(id, { manche: manche(p, id).numero, passage: p.vue<{ passage: number }>(id).passage, vote });
const etape = (p: PartieEssai, cible = "j1") => p.vue<{ etape: string }>(cible).etape;
const jusquaEtape = (p: PartieEssai, quoi: string): void => p.jusqua(() => etape(p) === quoi, `l’étape « ${quoi} »`);
const jusquaVote = (p: PartieEssai): void => jusquaEtape(p, "vote");
const auteurDuPassage = (p: PartieEssai): string => p.joueurs.find((id) => p.vue<Tel<"vote">>(id).mien) as string;
/** Ce joueur donne son coup de cœur au mème de `auteur`. */
const aimer = (p: PartieEssai, id: string, auteur: string): string | null =>
  p.envoyer(id, { manche: manche(p, id).numero, coeur: p.vue<Tel<"coeur">>(auteur).memes.findIndex((m) => m.mien) });

/** Toute la table écrit ; à chaque passage, `voteDe(votant, auteur)` décide. S’arrête au coup de cœur. */
function jouerVotes(p: PartieEssai, voteDe: (votant: string, auteur: string) => VoteMeme | null): void {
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
  jusquaEtape(p, "coeur");
}
/** …puis `coeurDe(joueur)` : l’auteur à qui il donne son coup de cœur. S’arrête aux auteurs. */
function jouerManche(p: PartieEssai, voteDe: (votant: string, auteur: string) => VoteMeme | null, coeurDe: (joueur: string) => string | null = () => null): void {
  jouerVotes(p, voteDe);
  for (const id of p.joueurs) {
    const auteur = coeurDe(id);
    if (auteur) expect(aimer(p, id, auteur)).toBeNull();
  }
  jusquaEtape(p, "auteurs");
}
const mancheSuivante = (p: PartieEssai): void => p.jusqua(() => p.etat.sousPhase !== "jeu" || etape(p) === "ecriture", "la manche suivante");
/** Points de chacun, d’après le dévoilement des auteurs. */
const pointsDe = (p: PartieEssai) => Object.fromEntries(p.vue<Tele<"auteurs">>("tele").memes.map((m) => [m.auteurId, m.points]));
const totaux = (p: PartieEssai) => Object.fromEntries(p.joueurs.map((id) => [id, p.vue<Tel<"auteurs">>(id).total]));

/** Vues de la télé d’une étape, sans les répétitions. */
function vuesTele<E extends VueTeleMemePasPeur["etape"]>(p: PartieEssai, quoi: E, cle: (v: Tele<E>) => string): Tele<E>[] {
  const vues = new Map<string, Tele<E>>();
  for (const { cible, vue, sousPhase } of p.vues) if (cible === "tele" && sousPhase !== "intro" && (vue as VueTeleMemePasPeur).etape === quoi) vues.set(cle(vue as Tele<E>), vue as Tele<E>);
  return [...vues.values()];
}
const manchesJouees = (p: PartieEssai) => vuesTele(p, "ecriture", (v) => String(v.manche.numero)).map((v) => v.manche);
const passagesJoues = (p: PartieEssai) => vuesTele(p, "passage", (v) => `${v.manche.numero}/${v.passage}`);
const auteursVus = (p: PartieEssai) => vuesTele(p, "auteurs", (v) => String(v.manche.numero));

const bots = (t: TableEssai, n: number, graine: number) => {
  const p = t.partie(n, { humains: 0, graine });
  p.finir();
  return p;
};
/** Huit parties de bots par taille de table : la durée reste celle d’un jeu qui respire, loin du garde-fou. */
const dureeTenue = (t: TableEssai, tailles: readonly number[], maxMs: number): void => {
  for (const n of tailles) {
    for (let graine = 1; graine <= 8; graine++) {
      const { temps } = bots(t, n, graine);
      expect(temps, `${n} joueurs, tirage ${graine}`).toBeGreaterThanOrEqual(120_000);
      expect(temps, `${n} joueurs, tirage ${graine}`).toBeLessThanOrEqual(maxMs);
    }
  }
};

verifierMiniJeu<VueTelephoneMemePasPeur, undefined>(memePasPeur, {
  parfait({ vue, joueur }) {
    if (vue.etape === "ecriture") return vue.envoye ? null : { manche: vue.manche.numero, choix: 0, textes: [blague(joueur, vue.manche.numero)] };
    if (vue.etape === "vote") return vue.vote ? null : { manche: vue.manche.numero, passage: vue.passage, vote: "pour" };
    if (vue.etape === "coeur") return vue.choix === null ? { manche: vue.manche.numero, coeur: vue.memes.findIndex((m) => !m.mien) } : null;
    return null;
  },

  regle: {
    "chacun écrit, puis chaque mème passe une fois : lecture, vote, verdict ; enfin tous ensemble, et les auteurs": (t) => {
      const p = t.partie(3);
      jouerManche(p, () => "pour", (id) => (id === "j1" ? "j2" : "j1"));
      const passages = passagesJoues(p);
      expect(passages).toHaveLength(3);
      expect(passages.map((v) => v.meme.textes[0]).sort()).toEqual(p.joueurs.map((id) => blague(id, 1)));
      const etapes = p.vues.flatMap(({ cible, vue }) => (cible === "tele" ? [(vue as Tele<"passage">).mode ?? (vue as { etape: string }).etape] : []));
      expect(etapes.filter((m, i) => m !== etapes[i - 1])).toEqual(["intro", "ecriture", ...Array.from({ length: 3 }, () => ["lecture", "vote", "verdict"]).flat(), "coeur", "auteurs"]);
      // Le coup de cœur les montre tous, dans l’ordre où ils sont passés ; les auteurs, à la même place.
      const [coeur] = vuesTele(p, "coeur", () => "un");
      expect(coeur!.memes).toEqual(passages.map((v) => v.meme));
      const { memes } = p.vue<Tele<"auteurs">>("tele");
      expect(memes.map((m) => m.textes)).toEqual(passages.map((v) => v.meme.textes));
      for (const m of memes) expect(m.textes[0]).toBe(blague(m.auteurId, 1));
    },
    "deux manches : un sujet libre, puis un sujet imposé, et chacun a toujours son propre modèle": (t) => {
      const p = t.partie(3);
      while (p.etat.sousPhase === "jeu") {
        expect(new Set(p.joueurs.map((id) => p.vue<Tel<"ecriture">>(id).supports[0]!.src)).size).toBe(3);
        jouerManche(p, () => "pour");
        mancheSuivante(p);
      }
      const manches = manchesJouees(p);
      expect(manches.map((m) => [m.numero, m.manches, m.format])).toEqual([[1, 2, "hasard"], [2, 2, "theme"]]);
      expect(THEMES.map((x) => x.titre)).toContain(manches[1]!.theme);
    },
    "coup de cœur : un seul par joueur, jamais pour soi, et on peut en changer jusqu’à la fin": (t) => {
      const p = t.partie(4);
      jouerVotes(p, () => "bof");
      const { memes } = p.vue<Tel<"coeur">>("j1");
      expect(memes.map((m) => m.mien).filter(Boolean)).toHaveLength(1);
      expect(aimer(p, "j1", "j1")).toBe("Pas de coup de cœur pour toi-même.");
      expect(p.vue<Tel<"coeur">>("j1").choix).toBeNull();
      expect(aimer(p, "j1", "j2")).toBeNull();
      expect(aimer(p, "j1", "j3")).toBeNull();
      expect(memes[p.vue<Tel<"coeur">>("j1").choix!]!.textes[0]).toBe(blague("j3", 1));
      expect(p.vue<Tele<"coeur">>("tele")).toMatchObject({ votes: 1, attendus: 4 });
      jusquaEtape(p, "auteurs");
      expect(Object.fromEntries(p.vue<Tele<"auteurs">>("tele").memes.map((m) => [m.auteurId, m.coeurs]))).toEqual({ j1: 0, j2: 0, j3: 1, j4: 0 });
    },
    "un seul mème dans la manche : pas de coup de cœur, on passe à son auteur": (t) => {
      const p = t.partie(3);
      ecrire(p, "j2");
      p.jusqua(() => etape(p) === "auteurs", "les auteurs");
      expect(vuesTele(p, "coeur", () => "un")).toHaveLength(0);
      expect(p.vue<Tele<"auteurs">>("tele").memes).toMatchObject([{ auteurId: "j2", coeurs: 0 }]);
    },
    "l’entraînement : une image chacun, un seul mème montré et voté, et rien d’autre, en moins de 90 s": (t) => {
      for (const n of [3, 8]) {
        const p = t.partie(n, { entrainement: true });
        expect(p.vue<Tel<"ecriture">>("j1")).toMatchObject({ manche: { essai: true, titre: "Essai" }, relances: 0, prochain: null });
        for (const id of p.joueurs) ecrire(p, id);
        jusquaVote(p);
        expect(p.vue("tele")).toMatchObject({ passage: 0, passages: 1 });
        for (const id of p.joueurs) voter(p, id, "pour");
        p.finir();
        expect(manchesJouees(p)).toHaveLength(1);
        expect(passagesJoues(p)).toHaveLength(1);
        expect(vuesTele(p, "coeur", () => "un")).toHaveLength(0);
        // Une table muette le finit aussi.
        const muette = t.partie(n, { entrainement: true });
        muette.finir();
        expect(muette.temps).toBeLessThan(90_000);
      }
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
      mancheSuivante(p);
      expect(p.vue<Tel<"ecriture">>("j1")).toMatchObject({ relances: MEME_RELANCES_MAX });
    },
    "à huit, toutes les relances utilisées aux deux manches : jamais deux fois le même modèle": (t) => {
      for (const secours of [false, true]) {
        for (const graine of [1, 2, 3]) {
          const p = t.partie(8, { graine });
          const montres = new Set<string>();
          while (p.etat.sousPhase === "jeu") {
            for (const id of p.joueurs) for (let i = 0; i < MEME_RELANCES_MAX; i++) expect(relancer(p, id)).toBeNull();
            const vus = p.joueurs.flatMap((id) => p.vue<Tel<"ecriture">>(id).supports.map((x) => x.src));
            expect(new Set(vus).size, `manche ${manche(p).numero}`).toBe(8 * (MEME_RELANCES_MAX + 1));
            if (!secours) {
              for (const src of vus) expect(montres.has(src), src).toBe(false);
              expect(vus.every((src) => src.startsWith("https://i.imgflip.com/"))).toBe(true);
            }
            for (const [i, id] of p.joueurs.entries()) {
              const choix = i % (MEME_RELANCES_MAX + 1);
              montres.add(p.vue<Tel<"ecriture">>(id).supports[choix]!.src);
              expect(ecrire(p, id, { choix, secours, textes: ["Oui"] })).toBeNull();
            }
            mancheSuivante(p);
          }
          expect(manchesJouees(p)).toHaveLength(2);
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
      p.jusqua(() => etape(p) === "auteurs", "les auteurs");
      const sien = p.vue<Tele<"auteurs">>("tele").memes.find((m) => m.auteurId === "j1")!;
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
  },

  score: {
    "« Drôle » donne 100 points, « Bof » 50, « Pas drôle » rien, et l’auteur ne vote pas pour lui-même": (t) => {
      const p = t.partie(4);
      const votes: Record<string, VoteMeme[]> = { j1: ["pour", "pour", "pour"], j2: ["pour", "pour", "contre"], j3: ["pour", "bof", "bof"], j4: ["contre", "contre", "contre"] };
      jouerManche(p, (votant, auteur) => (votant === auteur ? "pour" : votes[auteur]![p.joueurs.filter((id) => id !== auteur).indexOf(votant)]!));
      const attendu = { j1: 300, j2: 200, j3: 200, j4: 0 };
      expect(pointsDe(p)).toEqual(attendu);
      expect(totaux(p)).toEqual(attendu);
      const verdicts = passagesJoues(p).map((v) => v.verdict!);
      expect(verdicts.map((v) => v.points).sort((a, b) => b - a)).toEqual([300, 200, 200, 0]);
      expect(verdicts.map((v) => v.votes)).toContainEqual({ pour: 1, bof: 2, contre: 0 });
      expect(p.couper()[0]).toBe("j1");
      expect(p.classement.at(-1)).toBe("j4");
      expect(p.vue<Tele<"resultats">>("tele").classement.map((c) => c.score)).toEqual([300, 200, 200, 0]);
    },
    "chaque coup de cœur ajoute 200 points au mème qui le reçoit, et rien à qui le donne": (t) => {
      const p = t.partie(4);
      jouerManche(p, (votant, auteur) => (votant === auteur ? null : "bof"), (id) => (id === "j2" ? "j3" : "j2"));
      expect(pointsDe(p)).toEqual({ j1: 150, j2: 750, j3: 350, j4: 150 });
      expect(p.vue<Tel<"auteurs">>("j2")).toMatchObject({ mien: { coeurs: 3, points: 750 }, total: 750 });
      p.couper();
      expect(p.vue<Tele<"resultats">>("tele").classement[0]).toEqual({ joueurId: "j2", score: 750, memes: 1, coeurs: 3 });
      expect(p.vue<Tele<"resultats">>("tele").meilleur).toMatchObject({ auteurId: "j2", points: 750, coeurs: 3 });
    },
    "un vote changé avant la fin : seul le dernier compte": (t) => {
      const p = t.partie(3);
      for (const id of p.joueurs) ecrire(p, id);
      jusquaVote(p);
      const [a, b] = p.joueurs.filter((id) => id !== auteurDuPassage(p)) as [string, string];
      for (const [id, vote] of [[a, "pour"], [a, "contre"], [b, "contre"], [b, "bof"]] as const) expect(voter(p, id, vote)).toBeNull();
      expect(p.vue<Tele<"passage">>("tele").votes).toBe(2);
      jusquaEtape(p, "verdict");
      expect(p.vue<Tele<"passage">>("tele").verdict).toEqual({ votes: { pour: 0, bof: 1, contre: 1 }, points: 50 });
    },
    "les points des deux manches s’ajoutent, et un total ne baisse jamais": (t) => {
      const p = t.partie(3);
      jouerManche(p, (votant, auteur) => (votant === auteur ? null : auteur === "j1" ? "pour" : "bof"), (id) => (id === "j1" ? null : "j1"));
      expect(totaux(p)).toEqual({ j1: 600, j2: 100, j3: 100 });
      mancheSuivante(p);
      jouerManche(p, (votant, auteur) => (votant === auteur ? null : auteur === "j2" ? "pour" : "contre"));
      expect(totaux(p)).toEqual({ j1: 600, j2: 300, j3: 100 });
      p.finir();
      expect(Object.fromEntries(p.vue<Tele<"resultats">>("tele").classement.map((c) => [c.joueurId, c.score]))).toEqual({ j1: 600, j2: 300, j3: 100 });
    },
    "avec des bots, aucun écran ne montre un nombre sous 0": (t) => {
      for (const n of [3, 5, 8]) {
        for (let graine = 1; graine <= 3; graine++) {
          const p = bots(t, n, graine);
          for (const { cible, vue } of p.vues) expect(JSON.stringify(vue), `${n} joueurs, tirage ${graine}, ${cible}`).not.toMatch(/"(points|total|score|coeurs)":-/);
        }
      }
    },
  },

  departage: {
    "à égalité, le plus de coups de cœur reçus passe devant": (t) => {
      const p = t.partie(4);
      // Mème de j1 : deux « Drôle », 200 points. Mème de j4 : un coup de cœur, 200 points.
      jouerManche(p, (votant, auteur) => (votant === auteur ? null : auteur === "j1" && votant !== "j4" ? "pour" : "contre"), (id) => (id === "j2" ? "j4" : null));
      expect(pointsDe(p)).toEqual({ j1: 200, j2: 0, j3: 0, j4: 200 });
      expect(p.couper().slice(0, 2)).toEqual(["j4", "j1"]);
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
    "voter pendant la lecture, ou écrire après la fin : refusé avec la raison": (t) => {
      const p = t.partie(3);
      for (const id of p.joueurs) ecrire(p, id);
      expect(etape(p)).toBe("lecture");
      expect(voter(p, "j1", "pour")).toBe("Regarde la télé\u00a0: le vote ouvre juste après.");
      expect(p.envoyer("j1", { manche: 1, choix: 0, textes: ["Trop tard"] })).toBe("Trop tard, la partie a avancé.");
      jusquaVote(p);
      expect(p.envoyer("j1", { manche: 1, passage: 2, vote: "pour" })).toBe("Trop tard, la partie a avancé.");
      expect(p.envoyer("j1", { manche: 1, coeur: 0 })).toBe("Trop tard, la partie a avancé.");
    },
    "un coup de cœur pour un mème qui n’existe pas : refusé": (t) => {
      const p = t.partie(3);
      jouerVotes(p, () => "bof");
      expect(p.envoyer("j1", { manche: 1, coeur: 5 })).toBe("Ce mème n’existe pas.");
      expect(p.envoyer("j1", { manche: 2, coeur: 0 })).toBe("Trop tard, la partie a avancé.");
      expect(p.vue<Tel<"coeur">>("j1").choix).toBeNull();
    },
    "un message mal formé est refusé": (t) => {
      const p = t.partie(3);
      for (const m of [null, "coucou", { manche: 1 }, { manche: 1, choix: 0, textes: "a" }, { manche: 1, choix: 0, textes: [3] }, { manche: 1, passage: 0, vote: "coeur" }, { manche: 1, coeur: "j2" }, { manche: 1, choix: 0, textes: ["a"], brouillon: false }, { manche: 1, choix: 0, textes: ["a"], auteur: "j2" }]) {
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
      for (const graine of [1, 2, 3, 4, 5, 6]) {
        for (const v of passagesJoues(bots(t, 6, graine))) {
          const texte = cle(v.meme.textes);
          const adaptee = propres.get(v.meme.support.id)!.has(texte) || themes.get(v.manche.theme ?? "")?.has(texte) === true;
          expect(adaptee || passePartout.has(texte), texte).toBe(true);
          v.meme.support.zones.forEach((z, i) => expect(v.meme.textes[i]!.length).toBeLessThanOrEqual(z.max));
          if (adaptee) adaptees++;
          total++;
        }
      }
      expect(total).toBe(72);
      expect(adaptees / total).toBeGreaterThan(0.6);
    },
    "à table égale, deux bots n’écrivent jamais la même chose dans une manche, et leurs votes varient": (t) => {
      const votes: Record<VoteMeme, number> = { pour: 0, bof: 0, contre: 0 };
      for (let graine = 1; graine <= 24; graine++) {
        const parManche = new Map<number, string[]>();
        for (const v of passagesJoues(bots(t, 8, graine))) {
          // Sans les zones vides : la même blague sur deux modèles différents reste la même blague.
          parManche.set(v.manche.numero, [...(parManche.get(v.manche.numero) ?? []), v.meme.textes.filter(Boolean).join(" ")]);
          for (const [vote, n] of Object.entries(v.verdict!.votes)) votes[vote as VoteMeme] += n;
        }
        for (const textes of parManche.values()) expect(textes.filter((x, i) => textes.indexOf(x) !== i), `tirage ${graine}`).toEqual([]);
      }
      const somme = votes.pour + votes.bof + votes.contre;
      for (const v of ["pour", "bof", "contre"] as const) expect(votes[v] / somme, v).toBeGreaterThan(0.1);
    },
    "chaque bot donne un coup de cœur, jamais au sien, et ils n’ont pas tous le même préféré": (t) => {
      let unanimes = 0;
      for (let graine = 1; graine <= 10; graine++) {
        for (const { memes } of auteursVus(bots(t, 5, graine))) {
          expect(memes.reduce((s, m) => s + m.coeurs, 0), `tirage ${graine}`).toBe(5);
          for (const m of memes) expect(m.coeurs).toBeLessThanOrEqual(4);
          if (memes.some((m) => m.coeurs === 4)) unanimes++;
        }
      }
      expect(unanimes).toBeLessThan(6);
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
      expect(p.maintenant - debut).toBeLessThanOrEqual(4_000);
      expect(p.vue<Tele<"passage">>("tele").verdict!.votes).toEqual({ pour: 2, bof: 0, contre: 0 });
    },
    "le dernier à donner son cœur s’en va : les auteurs se dévoilent, et son mème garde les siens": (t) => {
      const p = t.partie(4);
      jouerVotes(p, () => "bof");
      for (const id of ["j1", "j2", "j3"]) aimer(p, id, "j4");
      const debut = p.maintenant;
      p.deconnecter("j4");
      p.jusqua(() => etape(p, "tele") === "auteurs", "les auteurs");
      expect(p.maintenant - debut).toBeLessThanOrEqual(6_100);
      expect(p.vue<Tele<"auteurs">>("tele").memes.find((m) => m.auteurId === "j4")).toMatchObject({ coeurs: 3 });
    },
    "le mème d’un joueur parti passe quand même, envoyé ou seulement tapé": (t) => {
      const p = t.partie(4);
      ecrire(p, "j4");
      p.deconnecter("j4");
      ecrire(p, "j3", { textes: ["Pas encore envoyé"], brouillon: true });
      p.deconnecter("j3");
      for (const id of ["j1", "j2"]) ecrire(p, id);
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
    "revenu pendant l’écriture, on retrouve ce qu’on était en train d’écrire": (t) => {
      const p = t.partie(4);
      relancer(p, "j2");
      expect(ecrire(p, "j2", { choix: 1, textes: ["", "Je n’ai pas fi"], brouillon: true })).toBeNull();
      p.deconnecter("j2");
      p.avancer(2_000);
      p.reconnecter("j2");
      expect(p.vue<Tel<"ecriture">>("j2")).toMatchObject({ envoye: null, brouillon: { choix: 1, textes: ["", "Je n’ai pas fi"] } });
    },
    "revenu pendant le vote ou le coup de cœur, on répond comme les autres": (t) => {
      const p = t.partie(4);
      p.deconnecter("j3");
      for (const id of ["j1", "j2", "j4"]) ecrire(p, id);
      jusquaVote(p);
      p.reconnecter("j3");
      expect(p.vue<Tel<"vote">>("j3")).toMatchObject({ etape: "vote", passage: 0, mien: false });
      expect(voter(p, "j3", "pour")).toBeNull();
      jusquaEtape(p, "verdict");
      expect(p.vue<Tele<"passage">>("tele").verdict!.votes.pour).toBe(1);
      p.jusqua(() => etape(p) === "coeur", "le coup de cœur");
      expect(aimer(p, "j3", "j1")).toBeNull();
      p.deconnecter("j3");
      p.reconnecter("j3");
      const v = p.vue<Tel<"coeur">>("j3");
      expect(v.memes[v.choix!]!.textes[0]).toBe(blague("j1", 1));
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
    "à 10 joueurs, l’écriture attend le dixième, les dix mèmes tiennent ensemble, et ses points comptent": (t) => {
      const p = t.partie(10);
      for (const id of p.joueurs.slice(0, 9)) ecrire(p, id);
      expect(etape(p, "tele")).toBe("ecriture");
      jouerManche(p, (_, auteur) => (auteur === "j10" ? "pour" : "bof"), (id) => (id === "j10" ? "j1" : "j10"));
      expect(p.vue<Tele<"auteurs">>("tele").memes).toHaveLength(10);
      expect(pointsDe(p)).toMatchObject({ j10: 900 + 9 * 200, j1: 450 + 200 });
      for (const { cible, vue } of p.vues) expect(JSON.stringify(vue).length, cible).toBeLessThan(16 * 1024);
      expect(p.couper()).toHaveLength(10);
      expect(p.classement[0]).toBe("j10");
    },
  },

  temps: {
    "personne n’écrit : deux fois deux minutes, puis la partie se termine d’elle-même": (t) => {
      for (const n of [3, 8]) {
        const p = t.partie(n);
        const { finJeuA } = p;
        expect(p.vue<Tele<"ecriture">>("tele")).toMatchObject({ finA: p.maintenant + 120_000, dureeMs: 120_000 });
        expect(p.vue<Tel<"ecriture">>("j1").finA).toBe(p.maintenant + 120_000);
        p.finir();
        expect(p.temps).toBeGreaterThanOrEqual(240_000);
        expect(p.maintenant).toBeLessThan(finJeuA);
        expect(manchesJouees(p)).toHaveLength(2);
        expect(passagesJoues(p)).toHaveLength(0);
      }
    },
    "le temps d’écrire s’arrête : un texte tapé mais pas envoyé est joué, un texte effacé ne l’est pas": (t) => {
      const p = t.partie(4);
      ecrire(p, "j1");
      ecrire(p, "j2", { textes: ["Pas encore envoyé"], brouillon: true });
      ecrire(p, "j3", { textes: ["Je change d’avis"], brouillon: true });
      ecrire(p, "j3", { textes: [""], brouillon: true });
      // Taper ne vaut pas envoyer : la table attend encore j2.
      ecrire(p, "j4");
      expect(p.vue<Tele<"ecriture">>("tele").joueurs.map((j) => j.pret)).toEqual([true, false, false, true]);
      p.jusqua(() => etape(p) === "lecture", "la lecture");
      expect(p.temps).toBeGreaterThanOrEqual(120_000);
      p.jusqua(() => etape(p) === "auteurs", "les auteurs");
      const memes = p.vue<Tele<"auteurs">>("tele").memes;
      expect(memes.map((m) => m.auteurId).sort()).toEqual(["j1", "j2", "j4"]);
      expect(memes.find((m) => m.auteurId === "j2")!.textes[0]).toBe("Pas encore envoyé");
    },
    "un mème déjà validé puis retouché : la version validée reste, jamais perdue": (t) => {
      const p = t.partie(3);
      ecrire(p, "j1", { textes: ["La bonne"] });
      ecrire(p, "j1", { textes: ["La bon"], brouillon: true });
      for (const id of ["j2", "j3"]) ecrire(p, id);
      p.jusqua(() => etape(p) === "auteurs", "les auteurs");
      expect(p.vue<Tele<"auteurs">>("tele").memes.find((m) => m.auteurId === "j1")!.textes[0]).toBe("La bonne");
    },
    "un mème reste au moins 8 s à l’écran, même si la table vote aussitôt, et plus s’il est long": (t) => {
      const duree = (textes: string[]) => {
        const p = t.partie(3);
        for (const id of p.joueurs) ecrire(p, id, { textes });
        const debut = p.maintenant;
        jusquaVote(p);
        for (const id of p.joueurs) voter(p, id, "pour");
        jusquaEtape(p, "verdict");
        return p.maintenant - debut;
      };
      const court = duree(["Oui"]);
      expect(court).toBeGreaterThanOrEqual(8_000);
      expect(court).toBeLessThan(8_300);
      expect(duree(["Quand tu relis enfin tous", "les messages du groupe"])).toBeGreaterThan(court + 500);
    },
    "le vote et le coup de cœur attendent une minute, et s’arrêtent dès que tout le monde a répondu": (t) => {
      const p = t.partie(3);
      for (const id of p.joueurs) ecrire(p, id);
      jusquaVote(p);
      expect(p.vue<Tel<"vote">>("j1")).toMatchObject({ dureeMs: 60_000, finA: p.vue<Tele<"passage">>("tele").finA });
      const debut = p.maintenant;
      jusquaEtape(p, "verdict");
      expect(p.maintenant - debut).toBeGreaterThanOrEqual(59_900);
      for (let i = 0; i < 2; i++) {
        jusquaVote(p);
        p.avancer(5_000);
        for (const id of p.joueurs) voter(p, id, "bof");
        const dernier = p.maintenant;
        jusquaEtape(p, "verdict");
        expect(p.maintenant - dernier).toBeLessThanOrEqual(1_600);
      }
      jusquaEtape(p, "coeur");
      expect(p.vue<Tel<"coeur">>("j1").dureeMs).toBe(60_000);
      const ouvert = p.maintenant;
      for (const id of p.joueurs) aimer(p, id, id === "j1" ? "j2" : "j1");
      jusquaEtape(p, "auteurs");
      // Assez pour les voir tous ensemble, même quand la table est pressée.
      expect(p.maintenant - ouvert).toBeGreaterThanOrEqual(6_000);
      expect(p.maintenant - ouvert).toBeLessThan(6_300);
    },
    "à huit et à dix, une table qui prend toujours tout son temps finit avant le garde-fou, sans vote expédié": (t) => {
      for (const [n, voteMin] of [[8, 28_000], [10, 21_000]] as const) {
        const p = t.partie(n);
        const { finJeuA } = p;
        while (p.etat.sousPhase === "jeu") {
          // Un texte aussi long que la première zone de son modèle l’accepte.
          for (const id of p.joueurs) {
            const max = p.vue<Tel<"ecriture">>(id).supports[0]!.zones[0]!.max;
            expect(ecrire(p, id, { textes: ["Encore un mot ".repeat(5).slice(0, max).trim()], brouillon: true })).toBeNull();
          }
          p.jusqua(() => etape(p) === "auteurs", "les auteurs");
          mancheSuivante(p);
        }
        expect(p.maintenant).toBeLessThan(finJeuA);
        const passages = passagesJoues(p);
        expect(passages).toHaveLength(2 * n);
        const votes = vuesTele(p, "passage", (v) => `${v.manche.numero}/${v.passage}/${v.mode}`).filter((v) => v.mode === "vote");
        expect(Math.min(...votes.map((v) => v.dureeMs))).toBeGreaterThanOrEqual(voteMin);
        expect(Math.min(...vuesTele(p, "coeur", (v) => String(v.manche.numero)).map((v) => v.dureeMs))).toBeGreaterThanOrEqual(30_000);
        expect(Math.min(...vuesTele(p, "ecriture", (v) => String(v.manche.numero)).map((v) => v.dureeMs))).toBeGreaterThanOrEqual(90_000);
      }
    },
    "avec des bots, à 3, 4 et 5 : moins de six minutes": (t) => dureeTenue(t, [3, 4, 5], 360_000),
    "avec des bots, à 6 et 8 : moins de neuf minutes": (t) => dureeTenue(t, [6, 8], 540_000),
    "avec des bots, à 10 : moins de onze minutes": (t) => dureeTenue(t, [10], 660_000),
    "phase raccourcie par le moteur : les comptes à rebours affichés sont vrais": (t) => {
      const p = t.partie(3, { dureeJeuMs: 60_000 });
      expect(p.vue<Tele<"ecriture">>("tele").finA).toBe(p.finJeuA);
      expect(p.vue<Tel<"ecriture">>("j2").finA).toBe(p.finJeuA);
    },
  },

  secret: {
    "pendant l’écriture, ni la télé ni les autres ne reçoivent le texte, envoyé ou non": (t) => {
      const p = t.partie(3);
      ecrire(p, "j1");
      ecrire(p, "j2", { brouillon: true });
      for (const cible of ["tele", "j3"]) expect(JSON.stringify(p.vue(cible)), cible).not.toContain("Blague");
      expect(JSON.stringify(p.vue("j1"))).not.toContain(blague("j2", 1));
      expect(p.vue<Tele<"ecriture">>("tele").joueurs[0]).toMatchObject({ joueurId: "j1", pret: true });
    },
    "avant la fin de la manche, rien ne dit de qui est un mème, ni qui a voté quoi": (t) => {
      const p = t.partie(4);
      const sansNom = (cible: string) => {
        const vue = JSON.stringify(p.vue(cible));
        for (const id of p.joueurs) expect(vue, `${etape(p)}, ${cible}`).not.toContain(`"${id}"`);
        return vue;
      };
      for (const id of p.joueurs) ecrire(p, id, { textes: ["La même phrase pour tous"] });
      jusquaVote(p);
      const auteur = auteurDuPassage(p);
      for (const id of p.joueurs.slice(0, 2)) voter(p, id, "contre");
      expect(p.vue<Tele<"passage">>("tele")).toMatchObject({ mode: "vote", votes: 2, attendus: 4, verdict: null });
      for (const cible of ["tele", ...p.joueurs]) {
        const vue = sansNom(cible);
        if (cible === "tele" || !p.joueurs.slice(0, 2).includes(cible)) expect(vue).not.toContain("contre");
      }
      expect(p.vue<Tel<"vote">>(auteur).mien).toBe(true);
      jusquaEtape(p, "verdict");
      for (const cible of ["tele", ...p.joueurs]) sansNom(cible);
      jusquaEtape(p, "coeur");
      aimer(p, "j1", "j2");
      for (const cible of ["tele", ...p.joueurs]) sansNom(cible);
    },
  },

  rendu: {
    "télé en écriture : la consigne, un mème, et qui a fini": async (t) => {
      const p = t.partie(3);
      ecrire(p, "j2");
      const ecran = await p.ecran("tele");
      expect(ecran).toContain("Tout le monde joue");
      expect(ecran).toContain("Écrivez votre mème");
      expect(ecran).toContain("Manche 1 sur 2");
      expect(ecran).toContain("Faites rire la table");
      expect(ecran).toContain("Un exemple. Les vôtres sont sur vos téléphones.");
      expect(ecran).toContain("Images\u00a0: imgflip.com");
      expect(ecran.match(/écrit/g)).toHaveLength(2);
      expect(ecran.match(/prêt/g)).toHaveLength(1);
    },
    "télé au passage : le texte du joueur et les votes, sans son nom ; les noms viennent à la fin de la manche": async (t) => {
      const p = t.partie(3);
      const pseudos = p.etat.joueurs.map((j) => j.pseudo);
      for (const id of p.joueurs) ecrire(p, id, { textes: ["Un <b>texte</b> & sa suite", "😂🎉"] });
      jusquaVote(p);
      const vote = await p.ecran("tele");
      expect(vote).toContain("sa suite");
      expect(vote).toContain("Drôle ou pas drôle\u00a0?");
      expect(vote).toMatch(/0\s+sur 3/);
      const auteur = auteurDuPassage(p);
      for (const id of p.joueurs) voter(p, id, "pour");
      jusquaEtape(p, "verdict");
      const verdict = await p.ecran("tele");
      expect(verdict).toContain("+200");
      for (const pseudo of pseudos) for (const ecran of [vote, verdict]) expect(ecran).not.toContain(pseudo);
      expect(await p.ecran(auteur)).toContain("+200");
      for (let i = 0; i < 2; i++) {
        jusquaVote(p);
        p.jusqua(() => etape(p) !== "vote", "la fin du vote");
      }
      jusquaEtape(p, "coeur");
      const coeur = await p.ecran("tele");
      expect(coeur).toContain("Votre coup de cœur\u00a0?");
      expect(coeur.match(/sa suite/g)).toHaveLength(3);
      for (const pseudo of pseudos) expect(coeur).not.toContain(pseudo);
      for (const id of p.joueurs) if (id !== auteur) aimer(p, id, auteur);
      jusquaEtape(p, "auteurs");
      const auteurs = await p.ecran("tele");
      for (const pseudo of pseudos) expect(auteurs).toContain(pseudo);
      expect(auteurs).toContain("Un cœur vaut 200\u00a0points");
      expect(auteurs).toContain("+600");
    },
    "téléphone : écrire, changer de modèle, envoyer, voter à trois boutons, puis choisir son préféré": async (t) => {
      const p = t.partie(3);
      const avant = await p.ecran("j1");
      for (const texte of ["À toi", "Écris ton mème", "Autre mème", "encore 5", "imgflip.com"]) expect(avant).toContain(texte);
      for (let i = 0; i < MEME_RELANCES_MAX; i++) relancer(p, "j1");
      const apres = await p.ecran("j1");
      expect(apres).toContain("les revoir");
      expect(apres).not.toContain("encore");
      ecrire(p, "j1");
      const envoye = await p.ecran("j1");
      expect(envoye).toContain("Envoyé");
      expect(envoye).not.toContain("À toi");
      for (const id of ["j2", "j3"]) ecrire(p, id);
      expect(await p.ecran("j1")).toContain("Regarde la télé");
      jusquaVote(p);
      const vote = await p.ecran(p.joueurs.find((id) => id !== auteurDuPassage(p))!);
      for (const texte of ["Drôle", "Bof", "Pas drôle"]) expect(vote).toContain(texte);
      expect(await p.ecran(auteurDuPassage(p))).toContain("ça ne compte pas");
      p.jusqua(() => etape(p) === "coeur", "le coup de cœur");
      const galerie = await p.ecran("j1");
      for (const texte of ["Un seul cœur", "le tien", blague("j2", 1), blague("j3", 1)]) expect(galerie).toContain(texte);
      aimer(p, "j1", "j2");
      expect(await p.ecran("j1")).toContain("Tu peux encore changer");
    },
    "résultats : le meilleur mème, son auteur, et le classement": async (t) => {
      const p = t.partie(3);
      jouerManche(p, (votant, auteur) => (votant === auteur ? null : auteur === "j2" ? "pour" : "bof"), (id) => (id === "j2" ? null : "j2"));
      p.couper();
      const ecran = await p.ecran("tele");
      expect(ecran).toContain("Le mème de la partie");
      expect(ecran).toContain(blague("j2", 1));
      expect(ecran).toContain("+600");
      const sien = await p.ecran("j2");
      expect(sien).toContain("600");
      expect(sien).toContain("2\u00a0coups de cœur");
    },
  },
});

describe("mème pas peur : souvenirs", () => {
  /** Le module, avec une oreille sur ce qu’il rend au moteur. */
  const jouer = async (n: number, scenario: (p: PartieEssai) => void): Promise<ResultatMiniJeu> => {
    const { PartieEssai } = await import("./conformite/partie-essai.js");
    let rendu: ResultatMiniJeu | null = null;
    const p = new PartieEssai({ ...memePasPeur, creer: (ctx) => {
      const instance = memePasPeur.creer(ctx);
      return { ...instance, terminer: () => (rendu = instance.terminer()) };
    } }, n);
    scenario(p);
    if (!rendu) throw new Error("Le jeu n’a rien rendu.");
    return rendu;
  };

  it("chaque mème de la partie devient un souvenir : son modèle, ses textes, son auteur et ses cœurs", async () => {
    const { souvenirs = [] } = await jouer(3, (p) => {
      jouerManche(p, () => "pour", (id) => (id === "j1" ? null : "j1"));
      mancheSuivante(p);
      jouerManche(p, () => "bof");
      p.finir();
    });
    expect(souvenirs).toHaveLength(6);
    const deJ1 = souvenirs.find((s) => s.titre === blague("j1", 1))!;
    expect(deJ1).toMatchObject({ genre: "meme", coeurs: 2 });
    expect(deJ1.auteur.pseudo).not.toBe("");
    const meme = lireSouvenirMeme(deJ1)!;
    expect(meme.textes[0]).toBe(blague("j1", 1));
    // Le serveur retrouve l’image à garder par son adresse, la page par son numéro.
    expect(meme.support.src).toMatch(/^https:\/\/i\.imgflip\.com\/\w+\.\w+$/);
    expect(MODELES.map((m) => m.id)).toContain(modeleDuMeme(meme));
    for (const s of souvenirs) expect(Buffer.byteLength(JSON.stringify(s))).toBeLessThan(2 * 1024);
  });

  it("sur une image du jeu, rien à demander au serveur ; et une partie sans mème ne garde rien", async () => {
    const { souvenirs = [] } = await jouer(3, (p) => {
      ecrire(p, "j1", { secours: true, textes: ["En haut", "En bas"] });
      p.jusqua(() => etape(p) === "auteurs", "les auteurs");
      p.couper();
    });
    expect(souvenirs.map((s) => s.titre)).toEqual(["En haut / En bas"]);
    const meme = lireSouvenirMeme(souvenirs[0]!)!;
    expect(modeleDuMeme(meme)).toBeNull();
    expect(meme.support.src.startsWith(`${MEME_DOSSIER_IMAGES}/`)).toBe(true);
    expect((await jouer(3, (p) => p.finir())).souvenirs).toEqual([]);
  });

  it("des données abîmées ne sont pas prises pour un mème", () => {
    const support = { id: "1", src: "/a.webp", zones: [], largeur: 3, hauteur: 2 };
    expect(lireSouvenirMeme({ genre: "meme", donnees: { support, textes: ["a"] } })).not.toBeNull();
    for (const donnees of [null, 3, {}, { support }, { support, textes: [3] }, { support: { ...support, largeur: 0 }, textes: [] }]) expect(lireSouvenirMeme({ genre: "meme", donnees })).toBeNull();
    expect(lireSouvenirMeme({ genre: "dessin", donnees: { support, textes: [] } })).toBeNull();
  });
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

