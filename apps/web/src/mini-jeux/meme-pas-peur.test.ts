// « Mème pas peur » : ce que dit la voix off, la coupure des textes dans l’image à enregistrer, et la télé en pleine hauteur.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { MancheMeme, MemeMontre, VueTeleMemePasPeur } from "@blink/shared";

const { voixMeme } = (await import(new URL("./meme-pas-peur/voix.ts", import.meta.url).href)) as typeof import("./meme-pas-peur/voix");
const { bandes, composer, couper, INTERLIGNE, largeurTexte, tailleTexte, tiennentA } = (await import(new URL("./meme-pas-peur/texte.ts", import.meta.url).href)) as typeof import("./meme-pas-peur/texte");
const { teleEntiere } = (await import(new URL("./meme-pas-peur/entiere.ts", import.meta.url).href)) as typeof import("./meme-pas-peur/entiere");

type Vue<E extends VueTeleMemePasPeur["etape"]> = Extract<VueTeleMemePasPeur, { etape: E }>;

const manche: MancheMeme = { numero: 1, manches: 2, titre: "Manche 1", essai: false, format: "hasard", theme: null };
const derniere: MancheMeme = { ...manche, numero: 2, titre: "Manche 2" };
const meme: MemeMontre = { support: { id: "1", src: "", largeur: 1, hauteur: 1, alt: "", zones: [], credit: null } as unknown as MemeMontre["support"], textes: ["Haut", "Bas"] };
const ecriture = (prets: number, m = manche): Vue<"ecriture"> => ({ etape: "ecriture", manche: m, finA: 0, dureeMs: 120_000, modele: { ...meme, auteurId: null, points: 0 }, joueurs: [1, 2, 3].map((i) => ({ joueurId: `j${i}`, pret: i <= prets, total: 0 })), attendus: 3, aCharger: [] });
const passage = (mode: Vue<"passage">["mode"], n = 0): Vue<"passage"> => ({ etape: "passage", mode, manche, passage: n, passages: 3, meme, suivant: null, finA: null, dureeMs: 60_000, votes: 0, attendus: 3, verdict: null });
const coeur: Vue<"coeur"> = { etape: "coeur", manche, finA: 0, dureeMs: 60_000, memes: [meme, meme, meme], votes: 0, attendus: 3 };
const auteurs: Vue<"auteurs"> = { etape: "auteurs", manche, memes: [] };

describe("Mème pas peur : la voix", () => {
  it("se tait à la première vue reçue, et quand un mème, un vote ou un cœur de plus arrive", () => {
    for (const v of [ecriture(0), passage("lecture"), passage("vote"), coeur, auteurs]) assert.deepEqual(voixMeme(v, null), []);
    assert.deepEqual(voixMeme(ecriture(2), ecriture(1)), []);
    assert.deepEqual(voixMeme({ ...passage("vote"), votes: 2 }, passage("vote")), []);
    assert.deepEqual(voixMeme({ ...coeur, votes: 1 }, coeur), []);
  });

  it("lance l’écriture, presse dix secondes avant la fin, et annonce la dernière manche", () => {
    assert.deepEqual(voixMeme(ecriture(0), { etape: "intro" }), [{ id: "meme.ecris" }, { id: "commun.temps", dansMs: 110_000 }]);
    assert.deepEqual(voixMeme(ecriture(0, derniere), auteurs), [{ id: "commun.derniere_manche" }, { id: "meme.ecris" }, { id: "commun.temps", dansMs: 110_000 }]);
  });

  it("au premier mème, parle toujours : c’est ce qui annule « Plus que quelques secondes »", () => {
    assert.deepEqual(voixMeme(passage("lecture"), ecriture(2)), [{ id: "commun.tout_le_monde" }]);
    assert.deepEqual(voixMeme(passage("lecture"), ecriture(1)), [{ id: "commun.regarde_tele" }]);
  });

  it("ne pose la question du vote qu’une fois par manche", () => {
    assert.deepEqual(voixMeme(passage("vote"), passage("lecture")), [{ id: "meme.vote" }]);
    assert.deepEqual(voixMeme(passage("vote", 1), passage("lecture", 1)), []);
    assert.deepEqual(voixMeme(passage("verdict"), passage("vote")), []);
  });

  it("demande le coup de cœur, puis montre les auteurs", () => {
    assert.deepEqual(voixMeme(coeur, passage("verdict", 2)), [{ id: "meme.coeur", urgente: true }, { id: "commun.temps", dansMs: 50_000 }]);
    assert.deepEqual(voixMeme(auteurs, coeur), [{ id: "commun.regarde_tele" }]);
  });

  it("ne cite que des répliques qui existent", () => {
    const textes = JSON.parse(readFileSync(new URL("../../../../outils/voix/repliques.json", import.meta.url), "utf8")) as Record<string, string>;
    const suite = [ecriture(0), passage("lecture"), passage("vote"), passage("verdict"), coeur, auteurs, ecriture(0, derniere)];
    const dites = suite.flatMap((v, i) => voixMeme(v, i === 0 ? { etape: "intro" } : suite[i - 1]));
    assert.ok(dites.length >= 8);
    for (const { id } of dites) assert.ok(textes[id], id);
  });
});

describe("Mème pas peur : le texte de l’image à enregistrer", () => {
  /** Une lettre, une unité. */
  const mesurer = (t: string) => t.length;

  it("garde tous les mots, dans l’ordre, et aucune ligne ne dépasse", () => {
    const texte = "Quand tu relis enfin tous les messages du groupe";
    for (const largeur of [12, 20, 31, 60]) {
      const lignes = couper(texte, largeur, mesurer);
      assert.equal(lignes.join(" "), texte);
      for (const l of lignes) assert.ok(l.length <= largeur, `${l} dépasse ${largeur}`);
    }
  });

  it("équilibre les lignes sans en ajouter", () => {
    assert.deepEqual(couper("un deux trois quatre", 15, mesurer), ["un deux", "trois quatre"]);
    assert.deepEqual(couper("court", 15, mesurer), ["court"]);
    assert.deepEqual(couper("", 15, mesurer), []);
  });

  it("coupe un mot plus long que la place, sans rien perdre", () => {
    const lignes = couper("hahahahahahahaha oui", 6, mesurer);
    assert.equal(lignes.join("").replace(/ /g, ""), "hahahahahahahahaoui");
    for (const l of lignes) assert.ok(l.length <= 6);
  });

  it("tient dans sa zone, à la plus grande taille possible", () => {
    for (const texte of ["Oui", "Quand tu relis enfin tous les messages du groupe", "QUAND TU RELIS ENFIN TOUS LES MESSAGES DU GROUPE DE FAMILLE", "ha".repeat(30)]) {
      for (const rapport of [1, 1.5, 16 / 9]) {
        const { taille, lignes } = composer(texte, { l: 94, h: 31 }, rapport);
        assert.equal(lignes.join(" ").replace(/ /g, ""), texte.replace(/ /g, ""));
        for (const l of lignes) assert.ok(largeurTexte(l) * taille <= 94, `« ${l} » est trop large`);
        assert.ok(lignes.length * INTERLIGNE * taille <= 31 / rapport, `« ${texte} » est trop haut`);
      }
    }
    assert.equal(composer("Oui", { l: 94, h: 31 }, 1, 13).taille, 13, "jamais sous le minimum");
  });
});

describe("Mème pas peur : la grille de la télé", () => {
  /** La case d’une manche à huit mèmes (`placeCase`), et les deux zones d’un modèle sans zones posées à la main. */
  const place = { largeur: 414, hauteur: 276 };
  const zones = [{ l: 94, h: 31 }, { l: 94, h: 31 }];

  it("garde les zones du modèle quand les textes y tiennent à 36 px, sinon passe en bandes", () => {
    assert.equal(tiennentA(36, ["Débat du soir", "Encore"], zones, 16 / 9, place), true);
    assert.equal(tiennentA(36, ["Débat du soir", "«\u00a0Qui a touché au chauffage\u00a0?\u00a0»"], zones, 16 / 9, place), false);
    assert.equal(tiennentA(36, ["", ""], zones, 16 / 9, place), true, "une zone vide ne compte pas");
  });

  it("dit la même chose que la taille calculée pour l’affichage", () => {
    for (const texte of ["Oui", "Débat du soir", "Le dernier toast au saumon", "Quand tu relis enfin tous les messages du groupe"]) {
      for (const rapport of [0.7, 1, 1.5, 16 / 9]) {
        const cote = Math.min(place.largeur, place.hauteur * rapport);
        const taille = (tailleTexte(texte, { l: 94, h: 31 }, rapport) * cote) / 100;
        // Un pas de calcul (un quart de %) sépare au plus les deux ; un texte court s’arrête à 10,5 % de l’image, et le CSS le remonte à 36 px.
        if (tiennentA(36, [texte], zones, rapport, place)) assert.ok(taille >= Math.min(36, 0.105 * cote) - 0.0025 * cote, `${texte} : ${taille} px`);
        else assert.ok(taille < 36, `${texte} : ${taille} px`);
      }
    }
  });

  it("en bandes, garde la largeur de l’image, s’élargit pour un long texte, et ne sort jamais de la case", () => {
    const image = place.hauteur * 0.8;
    const long = "Quand tu relis enfin tous les messages du groupe";
    const cri = "WAOUH MAMAN ".repeat(5).trim();
    assert.deepEqual(bandes(36, ["Mon chien", "quand j’ouvre le fromage"], 0.8, place), { largeur: Math.ceil(image), taille: 36 });
    const large = bandes(36, [long, ""], 0.8, place);
    assert.ok(large.largeur > image && large.largeur < place.largeur && large.taille === 36, JSON.stringify(large));
    const plein = bandes(36, [cri, cri], 0.8, place);
    const hauteur = 2 * couper(cri, (plein.largeur - 32) / plein.taille).length * INTERLIGNE * plein.taille;
    assert.ok(plein.largeur === place.largeur && plein.taille < 36 && hauteur <= place.hauteur, JSON.stringify(plein));
  });
});

describe("Mème pas peur : la télé en pleine hauteur", () => {
  it("du premier mot écrit aux auteurs, mais ni à l’introduction ni aux résultats", () => {
    for (const v of [ecriture(0), passage("vote"), coeur, auteurs]) assert.equal(teleEntiere(v), true, v.etape);
    for (const v of [null, { etape: "intro" }, { etape: "resultats" }]) assert.equal(teleEntiere(v), false);
  });
});
