// Blind test : jugement des réponses tapées. Tous les cas viennent du vrai catalogue : une réponse juste, même mal écrite, passe ;
// le nom d’un autre morceau, un mot courant ou la moitié d’un titre ne passent pas.
import { describe, expect, it } from "vitest";
import { MORCEAUX_BLIND_TEST, type MorceauBlindTest } from "../src/mini-jeux/blind-test-catalogues/index.js";
import { artistesAcceptes, distance, juger, motsDe, normaliser, nomsConnus, oreille } from "../src/mini-jeux/blind-test-reponse.js";

const CONNUS = nomsConnus(MORCEAUX_BLIND_TEST);

/** Un morceau du catalogue, par son titre (chanson) ou par le nom de l’œuvre (écran). */
function morceau(nom: string): MorceauBlindTest {
  const m = MORCEAUX_BLIND_TEST.find((x) => (x.oeuvre ?? x.titre) === nom);
  if (!m) throw new Error(`« ${nom} » n’est pas dans le catalogue`);
  return m;
}
/** « TA » : les deux moitiés ; « T » : le titre ou l’œuvre ; « A » : l’artiste ou le bonus ; « - » : rien. */
function lire(essai: string, nom: string): string {
  const j = juger(essai, morceau(nom), CONNUS);
  return `${j.principal ? "T" : ""}${j.second ? "A" : ""}` || "-";
}
const verifier = (cas: Record<string, [essai: string, attendu: string][]>) => {
  for (const [nom, essais] of Object.entries(cas)) for (const [essai, attendu] of essais) expect(lire(essai, nom), `${nom} ← « ${essai} »`).toBe(attendu);
};

describe("Blind test : le titre et l’artiste dans un seul champ", () => {
  it("accepte les deux, dans n’importe quel ordre, en une ou plusieurs fois", () => {
    verifier({
      "Dernière danse": [["dernière danse indila", "TA"], ["Indila Dernière danse", "TA"], ["indila - derniere danse", "TA"], ["DERNIERE DANSE de INDILA", "TA"], ["indila", "A"], ["derniere dance", "T"]],
      "Alexandrie Alexandra": [["claude francois alexandrie alexandra", "TA"], ["cloclo", "A"], ["alexandri alexandra", "T"]],
      "Je te donne": [["goldman je te donne", "TA"], ["jean jacques goldman", "A"], ["michael jones", "A"]],
      "Uptown Funk": [["uptown funk bruno mars", "TA"], ["mark ronson feat. bruno mars", "A"], ["up town funk", "T"]],
      Titanium: [["david guetta ft sia titanium", "TA"], ["sia", "A"], ["guetta", "A"]],
      Aïcha: [["Khaled Aicha", "TA"], ["cheb khaled", "A"], ["aïcha", "T"]],
    });
  });

  it("pardonne les accents, les articles, la ponctuation, les mots collés et les fautes", () => {
    verifier({
      "L’Été indien": [["l'ete indien", "T"], ["ete indien joe dassin", "TA"], ["lété indien", "T"], ["dassin", "A"]],
      "Les Champs-Élysées": [["champs elysees", "T"], ["aux champs élysée", "T"], ["les champs elysee joe dassin", "TA"]],
      Papaoutai: [["papa ou t'es", "T"], ["papaoutai stromae", "TA"], ["papa outai", "T"], ["papa où tu es", "T"], ["stromaé", "A"]],
      "Bohemian Rhapsody": [["bohemian rapsody", "T"], ["boemian rhapsodie queen", "TA"], ["kween", "A"]],
      "Hips Don’t Lie": [["hips dont lie", "T"], ["chakira hips don t lie", "TA"]],
      Djadja: [["jaja", "T"], ["djadja aya nakamura", "TA"], ["aya nakamoura", "A"]],
      "Smells Like Teen Spirit": [["smell like teen spirit nirvana", "TA"], ["smells like teen", "T"]],
      "Y.M.C.A.": [["ymca", "T"], ["y m c a village people", "TA"]],
      "Take On Me": [["a-ha take on me", "TA"], ["aha", "A"], ["take on me", "T"]],
      "Mambo No. 5": [["mambo number five", "T"], ["mambo n°5 lou bega", "TA"], ["mambo 5", "T"]],
      Happy: [["farel williams happy", "TA"], ["pharrell", "A"]],
      "What Is Love": [["what is love haddaway", "TA"], ["hadaway", "A"]],
      "Billie Jean": [["billy jean", "T"], ["mickael jackson", "A"], ["billie jean mj", "TA"]],
      "Seven Nation Army": [["white stripes", "A"], ["seven nation army", "T"]],
    });
  });

  it("accepte ce qu’on écrit autour : « je crois que c’est… de… »", () => {
    verifier({
      Zombie: [["je crois que c'est zombie des cranberries", "TA"], ["zombie", "T"]],
      Désenchantée: [["c'est désenchantée de mylene farmer", "TA"], ["la chanson desenchantee", "T"]],
      Thriller: [["triller de michael jackson", "TA"]],
    });
  });

  it("une version courte d’un titre long suffit, si elle dit l’essentiel", () => {
    verifier({
      "Wake Me Up Before You Go-Go": [["wake me up before you go", "T"], ["wham", "A"]],
      "I Got You (I Feel Good)": [["i feel good", "T"], ["i got you", "T"]],
      "Killing Me Softly With His Song": [["killing me softly", "T"], ["fugees", "A"]],
      "Waka Waka (This Time for Africa)": [["waka waka", "T"], ["waka waka shakira", "TA"]],
      "(I Can’t Get No) Satisfaction": [["satisfaction", "T"], ["i can't get no satisfaction", "T"], ["les stones", "A"]],
    });
  });
});

describe("Blind test : ce qui ne passe pas", () => {
  it("un mot courant ou la moitié d’un titre ne valide rien", () => {
    verifier({
      "Dernière danse": [["danse", "-"], ["dernière", "-"], ["la danse", "-"], ["alors on danse", "-"]],
      Papaoutai: [["papa", "-"], ["ou t es", "-"]],
      "Je veux": [["je", "-"], ["veux", "-"], ["je t'aime", "-"]],
      "I Will Survive": [["i will", "-"], ["survive", "-"]],
      Imagine: [["image", "-"], ["j'imagine que je ne sais pas", "-"]],
      Happy: [["be happy", "-"], ["happy birthday maman", "-"]],
      Belle: [["elle est belle cette chanson la", "-"], ["une belle histoire", "-"]],
      Africa: [["afrique du sud", "-"], ["saga africa", "-"]],
      "Hotel California": [["hotel", "-"], ["california", "-"]],
    });
  });

  it("le bon artiste compte même avec une autre de ses chansons, et le bon titre avec un mauvais artiste", () => {
    verifier({
      "Bohemian Rhapsody": [["queen we will rock you", "A"], ["queen", "A"]],
      Papaoutai: [["stromae formidable", "A"]],
      Thriller: [["thriller prince", "T"]],
      Titanic: [["titanic james cameron", "T"]],
    });
  });

  it("un mot d’un groupe au nom composé ne vaut pas l’artiste", () => {
    verifier({ September: [["fire", "-"], ["wind", "-"], ["earth", "-"], ["earth wind and fire", "A"], ["september earth wind fire", "TA"]] });
  });

  it("le nom d’un autre morceau du catalogue n’est jamais une faute de frappe", () => {
    verifier({
      "Bohemian Rhapsody": [["dancing queen", "-"], ["abba", "-"]],
      "Dancing Queen": [["queen", "-"], ["dancing queen", "T"]],
      Bella: [["belle", "-"], ["bella ciao", "-"], ["bella gims", "TA"]],
      "Wake Me Up": [["wake me up before you go go", "-"], ["wake me up avicii", "TA"]],
      "Wake Me Up Before You Go-Go": [["wake me up", "-"]],
      "Alors on danse": [["dernière danse", "-"], ["alors on danse", "T"]],
      "Believer": [["believe", "-"], ["believer", "T"]],
      Believe: [["believer", "-"], ["cher", "A"], ["pas cher du tout", "-"]],
    });
  });

  it("dit « presque » quand c’est proche, et rien quand c’est loin", () => {
    const presque = (essai: string, nom: string) => juger(essai, morceau(nom), CONNUS).presque;
    expect(presque("papaou", "Papaoutai")).toBe("principal");
    expect(presque("derniere", "Dernière danse")).toBe("principal");
    expect(presque("michael", "Thriller")).toBe("second");
    expect(presque("macarena", "Dernière danse")).toBeNull();
    expect(presque("je ne sais pas", "Thriller")).toBeNull();
    expect(presque("dernière danse indila", "Dernière danse")).toBeNull();
  });
});

describe("Blind test : les écrans", () => {
  it("le nom de l’œuvre suffit, en français ou en version originale", () => {
    verifier({
      "La Reine des neiges": [["reine des neiges", "T"], ["frozen", "T"], ["la reine des neige", "T"], ["libérée délivrée", "A"], ["anais delva", "A"]],
      "Le Roi lion": [["le roi lion", "T"], ["roi lion", "T"], ["the lion king", "T"]],
      "Harry Potter": [["hary poter", "T"], ["harry potter john williams", "TA"]],
      "Pirates des Caraïbes": [["pirate des caraibes", "T"], ["pirates of the caribbean", "T"]],
      Titanic: [["titanique", "T"], ["celine dion", "A"], ["my heart will go on", "A"]],
      "Rocky III": [["rocky", "T"], ["rocky 3", "T"], ["eye of the tiger", "A"], ["survivor", "A"]],
      "SOS Fantômes": [["ghostbusters", "T"], ["s.o.s. fantomes", "T"]],
      "James Bond": [["007", "T"], ["james bond", "T"], ["bond", "-"]],
    });
  });

  it("l’œuvre déjà trouvée, le titre de la chanson gagne le bonus même s’il contient son nom", () => {
    for (const m of MORCEAUX_BLIND_TEST) {
      if (m.oeuvre === undefined || [m.oeuvre, ...(m.autresOeuvres ?? [])].some((o) => normaliser(o) === normaliser(m.titre))) continue;
      expect(juger(m.titre, m, CONNUS, { principal: true }).second, `${m.oeuvre} : ${m.titre}`).toBe(true);
    }
  });

  it("le bonus ne se gagne pas deux fois avec le même mot", () => {
    for (const m of MORCEAUX_BLIND_TEST) {
      if (m.oeuvre === undefined || normaliser(m.titre) !== normaliser(m.oeuvre)) continue;
      expect(juger(m.oeuvre, m, CONNUS), m.oeuvre).toMatchObject({ principal: true, second: false });
    }
  });
});

describe("Blind test : sur tout le catalogue", () => {
  it("chaque titre, chaque artiste et chaque œuvre se trouvent, seuls ou ensemble", () => {
    for (const m of MORCEAUX_BLIND_TEST) {
      const principal = m.oeuvre ?? m.titre;
      expect(juger(principal, m, CONNUS).principal, `${principal}`).toBe(true);
      expect(juger(m.artiste, m, CONNUS).second, `${principal} : ${m.artiste}`).toBe(normaliser(m.artiste) !== normaliser(principal) || m.oeuvre === undefined);
      for (const essai of [`${principal} ${m.artiste}`, `${m.artiste} ${principal}`]) {
        if (normaliser(m.artiste) === normaliser(principal)) continue;
        expect(juger(essai, m, CONNUS), essai).toMatchObject({ principal: true, second: true });
      }
    }
  });

  it("une lettre oubliée dans un nom de six lettres ou plus se pardonne", () => {
    for (const m of MORCEAUX_BLIND_TEST) {
      const nom = m.oeuvre ?? m.titre;
      if (normaliser(nom).replace(/ /g, "").length < 6) continue;
      const lettres = [...nom.matchAll(/\p{L}/gu)].map((l) => l.index);
      const milieu = lettres[Math.floor(lettres.length / 2)] ?? 0;
      const essai = nom.slice(0, milieu) + nom.slice(milieu + 1);
      // Sauf quand la faute donne le nom d’un autre morceau (« Believer » sans son « r »).
      if (CONNUS.has(normaliser(essai).replace(/ /g, ""))) continue;
      // Ou quand elle fait disparaître un mot entier (« La La and » : « and » ne compte pas).
      if (motsDe(essai).length < motsDe(nom).length) continue;
      expect(juger(essai, m, CONNUS).principal, `${nom} ← « ${essai} »`).toBe(true);
    }
  });

  it("aucun titre ne valide un autre morceau", () => {
    const partages: string[] = [];
    const noms = (m: MorceauBlindTest) => new Set([m.titre, m.oeuvre ?? "", ...(m.autresTitres ?? []), ...(m.autresOeuvres ?? [])].filter(Boolean).map((n) => normaliser(n).replace(/ /g, "")));
    for (const m of MORCEAUX_BLIND_TEST) {
      const siens = noms(m);
      for (const autre of MORCEAUX_BLIND_TEST) {
        if (autre === m) continue;
        const essai = autre.oeuvre ?? autre.titre;
        if (siens.has(normaliser(essai).replace(/ /g, ""))) continue;
        if (juger(essai, m, CONNUS).principal) partages.push(`${m.oeuvre ?? m.titre} ← ${essai}`);
      }
    }
    expect(partages).toEqual([]);
  });

  it("aucun mot de tous les jours ne valide un morceau, sauf s’il est exactement son nom", () => {
    const mots = "bonjour salut maison voiture soleil amour femme homme danse musique chanson fête nuit jour coeur monde vie temps love you baby girl boy night day dance party music the film série jeu dessin français anglais je sais pas aucune idée trop facile connais rock rap pop disco années chanteur chanteuse".split(" ");
    for (const m of MORCEAUX_BLIND_TEST) {
      const noms = new Set([m.titre, m.oeuvre ?? "", ...(m.autresTitres ?? []), ...(m.autresOeuvres ?? []), ...artistesAcceptes(m)].map((n) => normaliser(n)));
      for (const mot of mots) {
        if (noms.has(normaliser(mot))) continue;
        const j = juger(mot, m, CONNUS);
        expect(j.principal || j.second, `${m.titre} (${m.artiste}) ← « ${mot} »`).toBe(false);
      }
    }
  });
});

describe("Blind test : les outils du jugement", () => {
  it("normalise, mesure et compare à l’oreille", () => {
    expect(normaliser("L’Été indien")).toBe("ete indien");
    expect(normaliser("a-ha")).toBe("a ha");
    expect(normaliser("Sweet Dreams (Are Made of This)")).toBe("sweet dreams");
    expect(distance("shakira", "shakria")).toBe(1);
    expect(distance("queen", "quen")).toBe(1);
    expect(oreille("chakira")).toBe(oreille("shakira"));
    expect(oreille("jaja")).toBe(oreille("djadja"));
  });

  it("chaque nom d’un duo compte", () => {
    expect(artistesAcceptes({ artiste: "Daft Punk & Pharrell Williams" })).toEqual(["Daft Punk & Pharrell Williams", "Daft Punk", "Pharrell Williams"]);
    expect(artistesAcceptes({ artiste: "Earth, Wind & Fire", autresArtistes: ["Earth Wind and Fire"] })).toContain("Earth Wind and Fire");
  });
});
