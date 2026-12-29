// Lire le parcours : cases visibles, cases atteignables, chemin en mots, fiche d’une case.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EtatPublic, JoueurPublic, Plateau } from "@blink/shared";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../composants/outils/charger-tsx.mjs");
const P = (await importer("./parcours.ts")) as typeof import("./parcours");
const { NOUVEAUTES, PLATEAU_POTAGER_SATURNE, navettesOuvertesAuTour, tournesolAuTour } = await import("@blink/shared");
type Cliche = import("./carte").Cliche;

const plateau = PLATEAU_POTAGER_SATURNE;
const joueur = (id: string, pieces = 20, x: Partial<JoueurPublic> = {}) => ({ id, pseudo: id === "moi" ? "Moi" : "Léa", couleur: "corail", pieces, effets: [], ...x }) as unknown as JoueurPublic;
const etat = (x: Partial<EtatPublic> = {}, p: Partial<EtatPublic["plateau"]> = {}) =>
  ({
    phase: "tour_joueur", etape: "choix", tour: 3, ordre: ["lea", "moi"], joueurActifId: "lea", joueurs: [joueur("moi"), joueur("lea")],
    plateau: { id: plateau.id, navetteOuverte: 1, navettesOuvertes: [1, 2], caseBlink: "P19", prixBlink: 20, nouveautes: [...NOUVEAUTES], ...p }, ...x,
  }) as unknown as EtatPublic;
const montre = (moi: string | null, x: Partial<Cliche["decor"]> = {}, lea: string | null = null): Cliche => ({ positions: { moi, lea }, caseBlink: "P19", decor: { tournesol: "est", citerne: 17, pousses: [], ...x } });
/** Une ligne droite A→B→C→D→E→F→G→H, avec un détour B→X→D. */
const ligne = { liens: [..."ABCDEFG"].map((c, i) => ({ de: c, vers: "ABCDEFGH"[i + 1]! })).concat([{ de: "B", vers: "X" }, { de: "X", vers: "D" }]) } as Pick<Plateau, "liens">;

describe("le plateau d’aujourd’hui", () => {
  it("une case pas encore ouverte se montre comme une petite case, sans rien annoncer", () => {
    const debut = P.plateauVisible(plateau, []);
    const types = new Set(debut.cases.map((c) => c.type));
    for (const t of ["boutique", "chaos", "serre", "lunette", "vol_blink", "cueillette"] as const) assert.ok(!types.has(t), t);
    assert.ok(types.has("petite"));
    assert.equal(P.plateauVisible(plateau, undefined), plateau, "un serveur plus ancien : tout est ouvert");
    assert.deepEqual(P.plateauVisible(plateau, [...NOUVEAUTES]).cases.map((c) => c.type), plateau.cases.map((c) => c.type));
  });

  it("aucune navette à quai avant qu’elles arrivent", () => {
    assert.deepEqual(P.navettesAQuai(etat({}, { nouveautes: [] })), []);
    assert.deepEqual(P.navettesAQuai(etat()), [1, 2]);
  });
});

describe("où mène mon prochain dé", () => {
  it("toutes les routes comptent, et chaque case dit les nombres qui y mènent", () => {
    const m = P.casesAtteignables(ligne, "A", []);
    assert.deepEqual(m.get("B"), [1]);
    assert.deepEqual(m.get("C"), [2]);
    assert.deepEqual(m.get("X"), [2]);
    assert.deepEqual(m.get("D"), [3], "deux routes de même longueur : un seul nombre");
    assert.deepEqual(m.get("G"), [6]);
    assert.equal(m.has("H"), false);
    assert.equal(P.casesAtteignables(ligne, null, []).size, 0);
  });

  it("ancré, le dé compte pour moitié, arrondi au supérieur", () => {
    const m = P.casesAtteignables(ligne, "A", [], null, P.lancer({ ancre: true }));
    assert.deepEqual([m.get("B"), m.get("C"), m.get("D"), m.has("E")], [[1, 2], [3, 4], [5, 6], false]);
  });

  it("les navettes sont celles du tour où je lancerai : après mon tour, celles de la manche suivante", () => {
    assert.deepEqual(P.navettesDeMonDe(etat(), "moi"), navettesOuvertesAuTour(3, 2), "je n’ai pas encore joué : celles de cette manche");
    assert.deepEqual(P.navettesDeMonDe(etat({ joueurActifId: "moi", ordre: ["lea", "moi"] }), "lea"), navettesOuvertesAuTour(4, 2));
    assert.deepEqual(P.navettesDeMonDe(etat({ joueurActifId: "moi", etape: "choix" }), "moi"), [1, 2], "mon dé n’est pas parti");
    assert.deepEqual(P.navettesDeMonDe(etat({ joueurActifId: "moi", etape: "case" }), "moi"), navettesOuvertesAuTour(4, 2));
  });

  it("pion en chemin : ma manche n’est pas finie, les navettes et le Tournesol restent ceux de maintenant", () => {
    for (const etape of ["de", "deplacement", "route", "blink", "halte", "station", "attraction"] as const) {
      const e = etat({ joueurActifId: "moi", etape, pasRestants: 3 });
      assert.equal(P.dejaJoue(e, "moi"), false, etape);
      assert.deepEqual(P.navettesDeMonDe(e, "moi"), [1, 2], etape);
    }
    assert.equal(P.dejaJoue(etat({ joueurActifId: "moi", etape: "station", pasRestants: 0 }), "moi"), true, "arrivé pile à la boutique : le prochain dé est à la manche suivante");
    for (const etape of ["case", "duel", "fin"] as const) assert.equal(P.dejaJoue(etat({ joueurActifId: "moi", etape }), "moi"), true, etape);
  });

  it("la Clé de navette d’un autre n’ouvre rien pour moi ; « Grand départ » ouvre pour tous", () => {
    const cle = { navettesOuvertes: [1, 2, 3] };
    assert.deepEqual(P.navettesDeMonDe(etat({}, cle), "moi"), navettesOuvertesAuTour(3, 2), "Léa a la Clé, pas moi");
    assert.deepEqual(P.navettesDeMonDe(etat({ joueurActifId: "moi" }, cle), "moi"), [1, 2, 3], "ma Clé");
    const depart = { evenement: { id: "grand_depart", etape: "actif" } as EtatPublic["evenement"] };
    assert.deepEqual(P.navettesDeMonDe(etat(depart, cle), "moi"), [1, 2, 3]);
  });

  it("chaque case du vrai plateau se rejoint depuis le départ, et six pas suffisent aux cases atteignables", () => {
    for (const c of plateau.cases) {
      for (const [id, faces] of P.casesAtteignables(plateau, c.id, [1, 2])) {
        assert.ok(plateau.cases.some((x) => x.id === id));
        assert.ok(faces.length > 0 && faces.every((f) => f >= 1 && f <= 6));
      }
    }
  });
});

describe("un dé qui sort de l’ordinaire", () => {
  const avec = (x: Partial<JoueurPublic>, e: Partial<EtatPublic> = {}) => P.monDe(etat({ joueurActifId: "moi", ...e }), joueur("moi", 20, x));

  it("deux dés vont de 2 à 12, un Dé choisi ne donne qu’un compte, et l’Ancre divise le total", () => {
    const deux = avec({ prochainDe: { des: 2, connu: 0 } });
    assert.deepEqual([...deux.pas.keys()], [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    assert.deepEqual([...avec({ prochainDe: { des: 0, connu: 4 } }).pas], [[4, 4]]);
    assert.deepEqual([...avec({ prochainDe: { des: 1, connu: 4 } }).pas.keys()], [5, 6, 7, 8, 9, 10], "Dé choisi et Dé double");
    assert.deepEqual([...avec({ effets: ["ancre"], prochainDe: { des: 0, connu: 5 } }).pas], [[5, 3]]);
    assert.equal(avec({}), P.lancer(), "le même objet : la carte ne se recalcule pas");
  });

  it("avec deux dés, la carte cercle les cases jusqu’à douze pas, et jamais à un pas", () => {
    const m = P.casesDeMonDe(plateau, "P01", [], "est", avec({ prochainDe: { des: 2, connu: 0 } }));
    assert.equal(m.has("P02"), false);
    assert.deepEqual(m.get("P03"), [2]);
    assert.ok([...m.values()].some((f) => f.includes(12)));
  });

  it("en chemin, seules comptent les cases qui restent", () => {
    const de = avec({}, { etape: "route", pasRestants: 2 });
    assert.deepEqual([...P.casesDeMonDe(plateau, "P01", [], "est", de).keys()].sort(), ["B1a", "P03"], "les deux routes de la bifurcation");
    assert.equal(avec({}, { etape: "deplacement", pasRestants: 2 }).pas.size, 0, "le pion saute : rien à annoncer");
  });

  it("après mon tour, le dé de la manche suivante est ordinaire", () => {
    assert.equal(avec({ prochainDe: { des: 2, connu: 0, arriere: true } }, { etape: "case" }), P.lancer());
  });

  it("Demi-tour : la carte regarde derrière moi, sans navette, et ne promet rien au-delà de ce dé", () => {
    const x = { prochainDe: { des: 1, connu: 0, arriere: true as const } };
    const moi = joueur("moi", 40, x);
    const e = etat({ joueurActifId: "moi", joueurs: [moi, joueur("lea")] });
    assert.deepEqual([...P.casesDeMonDe(plateau, "P05", [1, 2, 3], "est", avec(x)).keys()], ["P04", "P03", "P02", "P01", ...[...P.casesDeMonDe(plateau, "P05", [], "est", avec(x)).keys()].slice(4)]);
    assert.deepEqual(P.raccourcis(e, plateau, montre("P10"), moi), []);
    const blink = (id: string) => P.routeDuBlink(e, plateau, { ...montre("P05"), caseBlink: id }, moi);
    assert.deepEqual(blink("P02"), ["P05", "P04", "P03", "P02"]);
    assert.equal(blink("P07"), null, "devant moi : pas avec ce dé");
    const fiche = (id: string) => P.ficheDeCase(e, plateau, montre("P05"), moi, id)!;
    assert.match(fiche("P03").chemin, /À 2\u00A0cases de toi\. Fais un\u00A02/);
    assert.deepEqual([fiche("P07").chemin, fiche("P07").trajet], ["Hors de portée\u00A0: avec ton Demi-tour, tu recules.", null]);
  });

  it("quand le compte est connu, plus aucun nombre à faire", () => {
    const quatre = P.lancer({ des: 0, connu: 4 });
    assert.equal(P.phraseChemin({ pas: 4, faces: [4], peage: null }, quatre), "À 4\u00A0cases de toi. Ton dé peut t’y arrêter.");
    assert.equal(P.phraseAcces(3, quatre), "À portée de ton dé.");
    assert.equal(P.phraseAcces(4, quatre), "Départ à 4\u00A0cases de toi.");
    assert.equal(P.phraseAcces(1, P.lancer({ des: 2 })), "À portée de ton dé.", "deux dés font toujours 2 au moins");
    assert.equal(P.phraseAcces(8, P.lancer({ des: 2 })), "À portée avec un\u00A09 ou plus.");
  });
});

describe("le chemin, en mots", () => {
  it("les pas et les nombres du dé", () => {
    assert.equal(P.phraseChemin({ pas: 3, faces: [3], peage: null }), "À 3\u00A0cases de toi. Fais un\u00A03 pour tomber dessus.");
    assert.equal(P.phraseChemin({ pas: 1, faces: [1, 2], peage: null }), "À 1\u00A0case de toi. Fais un\u00A01 ou un\u00A02 pour tomber dessus.");
    assert.equal(P.phraseChemin({ pas: 12, faces: [], peage: null }), "À 12\u00A0cases de toi.");
    assert.equal(P.phraseChemin({ pas: 0, faces: [], peage: null }), "Tu es dessus.");
    assert.match(P.phraseChemin({ pas: null, faces: [], peage: null }), /Aucune route ouverte/);
    assert.match(P.phraseChemin({ pas: 2, faces: [2], peage: 5 }), /^À 2\u00A0cases de toi, en payant 5\u00A0pièces au Tournesol\./);
  });

  it("la route fermée du Tournesol ne compte que si j’ai de quoi la payer", () => {
    const est = plateau.liens.find((l) => l.aiguillage === "est")!;
    const ouest = plateau.liens.find((l) => l.aiguillage === "ouest")!;
    assert.deepEqual(P.cheminVers(plateau, est.de, est.vers, [], "est", true), { pas: 1, faces: [1], peage: null });
    assert.deepEqual(P.cheminVers(plateau, ouest.de, ouest.vers, [], "est", true), { pas: 1, faces: [1], peage: 5 });
    assert.notDeepEqual(P.cheminVers(plateau, ouest.de, ouest.vers, [], "est", false).faces, [1]);
  });
});

describe("la fiche d’une case", () => {
  const fiche = (id: string, e = etat(), m = montre("P01")) => P.ficheDeCase(e, P.plateauVisible(plateau, e.plateau.nouveautes), m, e.joueurs[0]!, id)!;
  const case1 = (type: string) => plateau.cases.find((c) => c.type === type)!.id;

  it("chaque case du plateau a un titre et une phrase, avec un vrai montant là où il y en a un", () => {
    for (const c of plateau.cases) {
      const f = fiche(c.id);
      assert.ok(f.titre.length > 3 && f.effet.endsWith("."), `${c.id} : ${f.titre}, ${f.effet}`);
      assert.doesNotMatch(f.effet, /undefined|NaN|[^\u00A0] (pièces?|[:;?!])/, c.id);
    }
    assert.equal(P.ficheDeCase(etat(), plateau, montre("P01"), joueur("moi"), "inconnue"), null);
  });

  it("au Crépuscule, bleue et rouge doublent, la petite case non", () => {
    const soir = { citerne: 0, crepuscule: true, prixBlink: 20 };
    const jour = { ...soir, crepuscule: false };
    assert.deepEqual([P.effetCase("bleue", jour), P.effetCase("bleue", soir)].map((t) => t.slice(0, 2)), ["+4", "+8"]);
    assert.deepEqual([P.effetCase("rouge", jour), P.effetCase("rouge", soir)].map((t) => t.slice(0, 2)), ["−2", "−4"]);
    assert.equal(P.effetCase("petite", jour), P.effetCase("petite", soir));
  });

  it("le Blink dit son prix et ce qui me manque", () => {
    assert.match(fiche("P19").notes[0]!.texte, /20\u00A0pièces\. Passer dessus suffit/);
    const pauvre = etat({ joueurs: [joueur("moi", 13), joueur("lea")] });
    assert.match(fiche("P19", pauvre).notes[0]!.texte, /Il t’en manque 7\./);
  });

  it("une case fermée se lit comme une petite case, et ne dit rien de ce qui viendra", () => {
    const f = fiche(case1("boutique"), etat({}, { nouveautes: [] }));
    assert.deepEqual([f.titre, f.type], ["Petite case", "petite"]);
    assert.match(f.effet, /^\+2\u00A0pièces/);
  });

  it("pièges, Pousses et navettes à quai, avec qui les a posés ; les joueurs dessus", () => {
    const id = case1("bleue");
    const e = etat({ pieges: [{ caseId: id, poseurId: "lea", jusquAuTour: 5 }] });
    const f = fiche(id, e, montre("P01", { pousses: [{ caseId: id, joueurId: "moi" }] }, id));
    assert.deepEqual(f.notes.map((n) => n.genre), ["piege", "pousse"]);
    assert.match(f.notes[0]!.texte, /Peau de banane de Léa\u00A0: −5\u00A0pièces/);
    assert.match(f.notes[1]!.texte, /^Ta Pousse/);
    assert.deepEqual(f.occupants.map((j) => j.id), ["lea"]);
    const quai = plateau.liens.find((l) => l.navette === 1)!;
    assert.ok(fiche(quai.de).notes.some((n) => n.genre === "navette"));
    assert.ok(!fiche(quai.de, etat({}, { nouveautes: [] })).notes.some((n) => n.genre === "navette"));
  });
});

describe("les raccourcis", () => {
  const de = (position: string | null, x: { navettes?: number[]; blink?: string; pieces?: number; effets?: string[]; etat?: Partial<EtatPublic> } = {}) => {
    const moi = joueur("moi", x.pieces ?? 0, { effets: (x.effets ?? []) as JoueurPublic["effets"] });
    const m = { ...montre(position), caseBlink: x.blink ?? "P37" };
    const e = etat({ joueurActifId: "moi", ...x.etat }, { navettesOuvertes: x.navettes ?? [2, 3], caseBlink: m.caseBlink });
    return { liste: P.raccourcis(e, plateau, m, moi), route: P.routeDuBlink(e, plateau, m, moi) };
  };

  it("la navette qui rapproche du Blink passe en tête, avec les cases gagnées", () => {
    const { liste, route } = de("P10");
    assert.deepEqual(liste.map((r) => [r.nom, r.aPortee, r.gain > 0]), [["Navette vers le Verger", true, true], ["Navette vers le Potager", false, false]]);
    const [verger] = liste;
    const sans = de("P10", { navettes: [] }).route!.length;
    assert.equal(route!.length, sans - verger!.gain, "le chemin tracé gagne exactement ce que dit le bouton");
    assert.ok(route!.join().includes("P13,P34"), "et il prend la navette");
    assert.equal(verger!.acces, "À portée avec un\u00A04 ou plus.");
    assert.equal(P.phraseGain(verger!), `−${verger!.gain}\u00A0cases`);
  });

  it("une navette hors de portée du prochain dé ne promet rien : elle aura changé avant que j’arrive", () => {
    const { liste, route } = de("P05");
    const verger = liste.find((r) => r.vers === "P34")!;
    assert.deepEqual([verger.aPortee, verger.gain, verger.loin], [false, 0, 8]);
    assert.equal(P.phraseGain(verger), "À\u00A08\u00A0cases");
    assert.equal(route!.join().includes("P13,P34"), false);
  });

  it("à portée, mais dans la mauvaise direction : pas plus court", () => {
    const verger = de("P10", { blink: "P16" }).liste.find((r) => r.vers === "P34")!;
    assert.deepEqual([verger.aPortee, verger.gain, P.phraseGain(verger)], [true, 0, "Pas plus court"]);
  });

  it("ancré, le dé porte moitié moins loin", () => {
    assert.equal(de("P10", { effets: ["ancre"] }).liste.find((r) => r.vers === "P34")!.aPortee, false, "3 cases au plus, et s’envoler en coûte une");
    assert.equal(de("P11", { effets: ["ancre"] }).liste.find((r) => r.vers === "P34")!.acces, "À portée avec un\u00A05 ou plus.");
  });

  it("le Tournesol n’est proposé que s’il fait gagner des cases et que je peux le payer", () => {
    const vers = { blink: "P17", navettes: [] };
    const riche = de("CS1", { ...vers, pieces: 40, etat: {} });
    const pauvre = de("CS1", { ...vers, pieces: 0 });
    const tournesol = (x: typeof riche) => x.liste.find((r) => r.id === "tournesol");
    assert.equal(tournesol(pauvre), undefined);
    // `montre` ouvre l’est : la sortie fermée est à l’ouest, qui n’aide que pour un Blink au Verger.
    assert.equal(tournesol(riche), undefined);
    const ouest = tournesol(de("CS1", { blink: "P36", navettes: [], pieces: 40 }));
    assert.ok(ouest && ouest.gain > 0, "vers le Verger, la sortie ouest coupe");
  });

  it("mon tour passé, ce sont les navettes et le Tournesol de la manche suivante", () => {
    const e = etat({ joueurActifId: "moi", etape: "case" }, {});
    assert.equal(P.tournesolDeMonDe(e, "moi", "est"), tournesolAuTour(4));
    assert.equal(P.tournesolDeMonDe(etat(), "moi", "est"), "est", "pas encore joué : ce que montre la télé");
    assert.equal(P.tournesolDeMonDe(e, "moi", null), null, "le Tournesol n’est pas encore arrivé");
    const apres = P.raccourcis(e, plateau, montre("P10"), joueur("moi", 0)).map((r) => r.navette).sort();
    assert.deepEqual(apres, [...navettesOuvertesAuTour(4, 2)].sort());
  });

  it("sans case connue, rien", () => {
    assert.deepEqual(de(null).liste, []);
    assert.equal(de(null).route, null);
  });

  it("l’accès se dit avec le dé qu’il faut", () => {
    assert.equal(P.phraseAcces(0), "Départ de ta case.");
    assert.equal(P.phraseAcces(5), "À portée avec un\u00A06.");
    assert.equal(P.phraseAcces(6), "Départ à 6\u00A0cases de toi.");
    assert.match(P.phraseAcces(null), /Aucune route/);
  });

  it("la fiche d’une case donne le chemin à tracer, le même que ses mots", () => {
    const f = P.ficheDeCase(etat({}, { navettesOuvertes: [2, 3] }), plateau, montre("P10"), joueur("moi", 0), "P13")!;
    assert.deepEqual([f.trajet!.at(0), f.trajet!.at(-1), f.trajet!.length - 1], ["P10", "P13", 3]);
    assert.match(f.chemin, /À 3\u00A0cases/);
  });
});
