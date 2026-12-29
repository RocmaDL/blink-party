// Les astuces en partie (docs/superpowers/specs/2026-12-28-retours-soiree.md, §5) : la phrase entière, puis le rappel, puis plus
// rien. Le registre lui-même (durées, une astuce par lot) est vérifié dans introduction.test.ts.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PLATEAU_POTAGER_SATURNE } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { NOTIONS, PASSAGES_MAX, passages, reunirPassages, typo } from "../src/moteur/notions.js";
import { Partie } from "../src/moteur/partie.js";
import { GraphePlateau } from "../src/moteur/plateau.js";
import { REGLAGES } from "../src/moteur/reglages.js";
import type { EtatMoteur } from "../src/moteur/types.js";
import { avancerJusqua, avancerJusquaEtape, avancerJusquaPhase, avancerJusquaTour, bancPotager, creerBanc, evenementsDe, installer, lancerDeImpose, type Banc } from "./aides.js";

const astuces = (banc: Banc, id: string) => evenementsDe(banc, "notion").filter((e) => e.notion === id);

/** Banc sans aucune astuce déjà dite. */
function neuf(): Banc {
  const banc = bancPotager({ notions: true });
  banc.partie.s.notionsVues = [];
  return banc;
}

describe("textes", () => {
  it("ce sont ceux que la voix prononce, avec les espaces insécables", () => {
    const repliques = JSON.parse(readFileSync(fileURLToPath(new URL("../../../outils/voix/repliques.json", import.meta.url)), "utf8")) as Record<string, unknown>;
    const texteDe = (id: string): string => {
      const r = repliques[id];
      return typo(typeof r === "string" ? r : (r as { texte: string }).texte);
    };
    for (const [id, n] of Object.entries(NOTIONS)) {
      expect(n.texte, id).toBe(texteDe(`notion.${id}`));
      expect(n.rappel, id).toBe(texteDe(`notion.${id}.rappel`));
      expect(`${n.texte} ${n.rappel}`, id).not.toMatch(/ [:;?!]|'/);
    }
  });
});

describe("sur le plateau", () => {
  it("le Blink : la phrase la première fois, le rappel avec la question la deuxième, puis la question seule", () => {
    const banc = neuf();
    const p = banc.partie;
    const vus: (string | undefined)[] = [];
    for (const id of ["j1", "j2", "j3"]) {
      avancerJusquaTour(banc, id);
      p.s.caseBlink = "P05";
      installer(banc, { [id]: { position: "P04", pieces: 60 } });
      const avant = astuces(banc, "blink").length;
      lancerDeImpose(banc, 1);
      avancerJusquaEtape(banc, "blink", id);
      vus.push(astuces(banc, "blink").slice(avant).at(-1)?.texte);
      p.agir(id, { type: "repondre_blink", acheter: false });
    }
    expect(vus).toEqual([NOTIONS["blink"]!.texte, NOTIONS["blink"]!.rappel, undefined]);
  });

  it("la question n’arrive qu’une fois l’astuce lue : un écran à la fois", () => {
    const banc = neuf();
    banc.partie.s.caseBlink = "P05";
    installer(banc, { j1: { position: "P05", pieces: 60 } }); // il démarre dessus
    lancerDeImpose(banc, 1);
    avancerJusqua(banc, () => astuces(banc, "blink").length === 1, 60_000, 50);
    expect(banc.partie.etatPrive("j1")?.actionAttendue?.type).not.toBe("blink");
    const debut = banc.horloge.maintenant();
    avancerJusquaEtape(banc, "blink", "j1");
    expect(banc.horloge.maintenant() - debut).toBeGreaterThanOrEqual(astuces(banc, "blink")[0]!.dureeMs - 100);
  });

  it("une attraction : son astuce vient quand on entre, pas quand on passe", () => {
    const banc = neuf();
    installer(banc, { j1: { position: "B4a", pieces: 0 } });
    lancerDeImpose(banc, 1);
    avancerJusquaEtape(banc, "halte", "j1");
    banc.partie.agir("j1", { type: "repondre_halte", entrer: false });
    expect(passages(banc.partie, "cueillette")).toBe(0);
    avancerJusquaTour(banc, "j2");
    installer(banc, { j2: { position: "B4a", pieces: 0 } });
    lancerDeImpose(banc, 1);
    avancerJusquaEtape(banc, "halte", "j2");
    banc.partie.agir("j2", { type: "repondre_halte", entrer: true });
    expect(passages(banc.partie, "cueillette")).toBe(1);
  });
});

describe("registre", () => {
  it("un ancien instantané, où chaque astuce vue n’est notée qu’une fois, garde ses rappels à dire", () => {
    const banc = bancPotager();
    const etat = JSON.parse(JSON.stringify(banc.partie.instantaneArret())) as EtatMoteur;
    etat.notionsVues = ["blink", "station"];
    const p = Partie.restaurer({ code: "ABCD", horloge: new HorlogeSimulee() }, etat);
    expect([passages(p, "blink"), passages(p, "station"), passages(p, "chaos")]).toEqual([1, 1, 0]);
    delete (etat as Partial<EtatMoteur>).notionsVues;
    expect(passages(Partie.restaurer({ code: "ABCD", horloge: new HorlogeSimulee() }, etat), "blink")).toBe(0);
  });

  it("retour à une sauvegarde : ce qui a été entendu ne se redit pas", () => {
    expect(reunirPassages(["blink"], ["blink", "blink", "chaos"]).sort()).toEqual(["blink", "blink", "chaos"]);
    expect(reunirPassages(["blink", "blink"], ["blink"])).toEqual(["blink", "blink"]);
    expect(reunirPassages(undefined, undefined)).toEqual([]);
  });

  it("parties entières : jamais plus de deux passages par astuce, la phrase puis le rappel", { timeout: 60_000 }, () => {
    for (const graine of [3, 4, 5]) {
      const banc = creerBanc({ humains: 0, bots: 4, graine, partie: { plateau: new GraphePlateau(PLATEAU_POTAGER_SATURNE), reglages: REGLAGES } });
      banc.partie.lancer(banc.capitaine);
      avancerJusquaPhase(banc, "podium");
      expect(evenementsDe(banc, "notion").length).toBeGreaterThan(5);
      for (const id of Object.keys(NOTIONS)) {
        const dites = astuces(banc, id);
        expect(dites.length, id).toBeLessThanOrEqual(PASSAGES_MAX);
        expect(dites.filter((e) => e.premiere).length, id).toBeLessThanOrEqual(1);
        expect(passages(banc.partie, id), id).toBeLessThanOrEqual(PASSAGES_MAX);
      }
    }
  });
});
