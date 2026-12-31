import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionAttendue, EtatPrive, EtatPublic, Plateau } from "@blink/shared";

const T = (await import(new URL("./tour.ts", import.meta.url).href)) as typeof import("./tour");

const etat = (surcharge: Partial<EtatPublic> = {}) =>
  ({ phase: "tour_joueur", joueurActifId: "j1", etape: "choix", pasRestants: null, ordre: ["j2", "j1", "j3"], ...surcharge }) as unknown as EtatPublic;
const prive = (joueurId: string, a: ActionAttendue) => ({ joueurId, actionAttendue: a, inventaire: [] }) as unknown as EtatPrive;

const monTour: ActionAttendue = { type: "mon_tour", objetsUtilisables: ["bouclier"], deJaLance: false };
const route: ActionAttendue = { type: "route", choix: [{ direction: "P6", libelle: "Continuer", chemin: ["P6", "P7", "P8"] }, { direction: "Q1", libelle: "Raccourci", chemin: ["Q1", "Q2"] }], parDefaut: "P6" };

describe("quelle route mène au Blink", () => {
  const liens = [["A", "B"], ["B", "C"], ["C", "D"], ["D", "Z"], ["A", "X"], ["X", "Z"]].map(([de, vers]) => ({ de: de!, vers: vers! })) as Plateau["liens"];
  const plateau = { liens: [...liens, { de: "C", vers: "Z", navette: 1, sensUnique: true }] } as Pick<Plateau, "liens">;

  it("compte les cases de chaque côté et désigne la plus courte", () => {
    assert.deepEqual(T.blinkParRoute(plateau, "A", ["B", "X"], "Z", [], null, 6), [{ blinkA: 4, plusCourt: false }, { blinkA: 2, plusCourt: true }]);
  });

  it("à égalité, aucune n’est « le plus court »", () => {
    assert.deepEqual(T.blinkParRoute(plateau, "A", ["X", "X"], "Z", [], null, 6).map((r) => r.plusCourt), [false, false]);
  });

  it("une navette ne compte que si le dé en cours l’atteint", () => {
    assert.equal(T.blinkParRoute(plateau, "A", ["B", "X"], "Z", [1], null, 3)[0]!.blinkA, 3);
    assert.equal(T.blinkParRoute(plateau, "A", ["B", "X"], "Z", [1], null, 2)[0]!.blinkA, 4);
  });

  it("à reculons ou plateau inconnu : on ne dit rien", () => {
    assert.deepEqual(T.blinkParRoute(plateau, "D", ["C"], "Z", [], null, 6), [{ blinkA: null, plusCourt: false }]);
    assert.equal(T.blinkParRoute(null, "A", ["B"], "Z", [], null, 6)[0]!.blinkA, null);
  });

  it("la distance s’écrit en premier, sauf quand la route passe par le Blink", () => {
    const e = (id: string, blink = false) => ({ id, type: "bleue" as const, blink });
    const route = { etapes: [e("B"), e("C")], certaines: 1 };
    assert.deepEqual(T.notesDeRoute(route, { manque: 5, blinkA: 7, plusCourt: true }), ["Blink à 7\u00A0cases, le plus court"]);
    assert.deepEqual(T.notesDeRoute(route, { manque: 5, blinkA: 12 }), ["Blink à 12\u00A0cases"]);
    assert.deepEqual(T.notesDeRoute({ etapes: [e("B", true)], certaines: 1 }, { manque: 0, blinkA: 1 }), ["Tu peux y acheter le Blink"]);
  });
});

describe("téléphone au tour par tour", () => {
  it("pas_d_action_hors_de_mon_tour : un téléphone non actif ne reçoit aucune action de tour", () => {
    for (const a of [monTour, route, { type: "station", offres: [], achatsRestants: 1 } as ActionAttendue, { type: "cible", objet: "ancre", ciblesPossibles: [] } as ActionAttendue, { type: "attraction", attraction: { id: "serre" } } as ActionAttendue, { type: "blink", prix: 20, pieces: 25, reste: 2 } as ActionAttendue, { type: "halte", lieu: "serre", nom: "La Serre", description: "", enPassant: true } as ActionAttendue]) {
      assert.deepEqual(T.actionAffichable(etat(), prive("j2", a)), { type: "attente" }, a.type);
      assert.equal(T.actionAffichable(etat(), prive("j1", a)), a, `${a.type} reste pour le joueur actif`);
    }
    assert.equal(T.estMonTour(etat(), prive("j2", monTour)), false);
    assert.equal(T.estMonTour(etat(), prive("j1", monTour)), true);
    assert.equal(T.estMonTour(etat({ phase: "recompenses" }), prive("j1", monTour)), false);
  });

  it("de_ordre_seulement_pendant_l_ordre_de_passage", () => {
    const d: ActionAttendue = { type: "de_ordre" };
    assert.equal(T.actionAffichable(etat({ phase: "ordre_passage", joueurActifId: null }), prive("j2", d)), d);
    assert.deepEqual(T.actionAffichable(etat(), prive("j2", d)), { type: "attente" });
  });

  it("le duel attend les deux joueurs, pendant son étape seulement", () => {
    const d: ActionAttendue = { type: "duel", adversaireId: "j1", mise: 5, deJaLance: false };
    assert.equal(T.actionAffichable(etat({ etape: "duel" }), prive("j2", d)), d, "le défenseur n’est pas le joueur actif");
    assert.deepEqual(T.actionAffichable(etat({ etape: "fin" }), prive("j2", d)), { type: "attente" });
  });

  it("les actions hors tour (objet gratuit, mini-jeu) ne sont pas filtrées", () => {
    const g: ActionAttendue = { type: "objet_gratuit", propositions: ["ancre"] };
    assert.equal(T.actionAffichable(etat({ phase: "recompenses", joueurActifId: null }), prive("j2", g)), g);
  });

  it("vibre_quand_c_est_mon_tour : une vibration de 200 ms au passage de faux à vrai", () => {
    const vibrations: number[] = [];
    const v = T.creerVibreur((ms) => void vibrations.push(ms));
    assert.equal(v.maj(true), false, "rien à la première observation");
    v.maj(false);
    assert.equal(v.maj(true), true);
    assert.equal(v.maj(true), false, "pas deux fois de suite");
    v.maj(false);
    v.maj(true);
    assert.deepEqual(vibrations, [200, 200]);
  });

  it("main_au_telephone : à l’annonce de son tour, puis chaque fois qu’un choix y attend ; jamais pendant que la télé joue", () => {
    const main = (e: Partial<EtatPublic>, a: ActionAttendue, id = "j1") => T.mainAuTelephone(etat(e), prive(id, a), a);
    const attente: ActionAttendue = { type: "attente" };
    assert.equal(main({ etape: "annonce" }, attente), true);
    assert.equal(main({ etape: "annonce" }, attente, "j2"), false, "pas le tour d’un autre");
    assert.equal(main({}, monTour), true);
    assert.equal(main({ etape: "deplacement" }, attente), false, "le pion avance à la télé");
    assert.equal(main({ etape: "route" }, route), true);
    assert.equal(main({ etape: "blink" }, { type: "blink", prix: 20, pieces: 25, reste: 2 }), true);
    assert.equal(main({ etape: "halte" }, { type: "halte", lieu: "boutique", nom: "La boutique", description: "", enPassant: true }), true);
    assert.equal(main({ etape: "de" }, { ...monTour, deJaLance: true } as ActionAttendue), false, "le dé roule à la télé");
    assert.equal(main({ phase: "recompenses", joueurActifId: null }, { type: "objet_gratuit", propositions: ["ancre"] }, "j2"), true);
    assert.equal(main({ phase: "mini_jeu", joueurActifId: null }, { type: "mini_jeu" }), false, "le mini-jeu a son décompte");
    assert.equal(main({ pause: { depuisA: 0 } as unknown as EtatPublic["pause"] }, monTour), false);
  });

  it("route_affiche_prochaine_case : le choix envoie la prochaine case, pas la case d’arrivée", () => {
    const choix = T.choixDeRoute(route as Extract<ActionAttendue, { type: "route" }>);
    assert.deepEqual(choix.map((c) => c.prochaineCase), ["P6", "Q1"]);
    assert.deepEqual(choix.map((c) => c.parDefaut), [true, false]);
    assert.deepEqual(choix.map((c) => c.chemin.length), [3, 2]);
    assert.deepEqual(T.actionChoisirRoute(choix[1]!), { type: "choisir_route", direction: "Q1" });
  });

  it("le libellé du serveur est découpé : nom, direction, Blink", () => {
    const [a, b] = T.choixDeRoute({ type: "route", parDefaut: "P6", choix: [
      { direction: "Q1", libelle: "Détour · vers le Port · 4 cases · passe par le Blink", chemin: ["Q1", "Q2"] },
      { direction: "P6", libelle: "Route principale" },
    ] });
    assert.deepEqual([a!.nom, a!.vers, a!.blink, a!.parDefaut], ["Détour", "vers le Port", true, false]);
    assert.deepEqual([b!.nom, b!.vers, b!.blink, b!.chemin], ["Route principale", null, false, ["P6"]]);
  });

  it("une route est certaine jusqu’au prochain choix, navettes à quai comprises", () => {
    const plateau = { cases: [{ id: "A", type: "bleue" }, { id: "B", type: "boutique" }, { id: "C", type: "rouge" }], liens: [{ de: "A", vers: "B" }, { de: "B", vers: "C" }] } as unknown as Plateau;
    const fourche = { ...plateau, liens: [...plateau.liens, { de: "B", vers: "A", navette: 2 }] } as unknown as Plateau;
    assert.equal(T.tracerRoute(plateau, ["A", "B", "C"], "X", []).certaines, 3);
    assert.equal(T.tracerRoute(fourche, ["A", "B", "C"], "X", []).certaines, 3, "navette fermée : pas de choix");
    assert.equal(T.tracerRoute(fourche, ["A", "B", "C"], "X", [2]).certaines, 2, "navette ouverte : un choix reste à faire");
    assert.equal(T.tracerRoute(null, ["A", "B"], "X", []).certaines, 1, "plateau inconnu");
    assert.deepEqual(T.tracerRoute(plateau, ["A", "B", "C"], "C", []).etapes.map((e) => [e.type, e.blink]), [["bleue", false], ["boutique", false], ["rouge", true]]);
  });

  it("avec un Demi-tour, une route se lit à l’envers", () => {
    // P1 → P2 → P3, détour P1 → B1 → P3 ; depuis P3 à reculons : P2 ou B1, puis P1, puis P0.
    const plateau = { cases: ["P0", "P1", "P2", "P3", "B1"].map((id) => ({ id, type: "bleue" })), liens: [{ de: "P0", vers: "P1" }, { de: "P1", vers: "P2" }, { de: "P2", vers: "P3" }, { de: "P1", vers: "B1" }, { de: "B1", vers: "P3" }, { de: "P2", vers: "P0", navette: 1, sensUnique: true }] } as unknown as Plateau;
    assert.equal(T.tracerRoute(plateau, ["P2", "P1", "P0"], "X", [1], "P3").certaines, 3, "ni fourche ni navette à reculons");
  });

  it("à la Clairière, la route ouverte est certaine pour qui ne peut pas tourner le Tournesol", () => {
    const plateau = { cases: ["CS3", "C0", "CE1", "CO1"].map((id) => ({ id, type: "bleue" })), liens: [{ de: "CS3", vers: "C0" }, { de: "C0", vers: "CE1", aiguillage: "est" }, { de: "C0", vers: "CO1", aiguillage: "ouest" }] } as unknown as Plateau;
    assert.equal(T.tracerRoute(plateau, ["CS3", "C0", "CE1"], "X", []).certaines, 2, "un choix attend au Tournesol");
    assert.equal(T.tracerRoute(plateau, ["CS3", "C0", "CE1"], "X", [], null, "est").certaines, 3, "sans pièces, le pion suit la route ouverte");
  });

  it("tourner le Tournesol annonce son prix", () => {
    const [a, b] = T.choixDeRoute({ type: "route", parDefaut: "CE1", choix: [
      { direction: "CE1", libelle: "Vers l’Observatoire · vers l’Observatoire · 2 cases", aiguillage: "est" },
      { direction: "CO1", libelle: "Tourner le Tournesol · vers le Verger · 2 cases", prix: 5, aiguillage: "ouest" },
    ] });
    assert.deepEqual([a!.nom, a!.prix], ["Vers l’Observatoire", null]);
    assert.deepEqual([b!.nom, b!.vers, b!.prix], ["Tourner le Tournesol", "vers le Verger", 5]);
  });

  const e = (type: string, blink = false, id = type) => ({ id, type, blink }) as import("./tour").EtapeRoute;
  const moi = { id: "a", pieces: 12 };

  it("une route dit le Blink, les lieux croisés et le choix suivant, sans promettre au-delà", () => {
    assert.deepEqual(T.notesDeRoute({ etapes: [e("bleue", true), e("boutique"), e("rouge")], certaines: 3 }, { manque: 0 }), ["Tu peux y acheter le Blink", "Passe par la boutique"]);
    assert.deepEqual(T.notesDeRoute({ etapes: [e("bleue"), e("boutique"), e("rouge", true)], certaines: 1 }, { manque: -5 }), ["Peut mener au Blink", "Autre choix en route"]);
    assert.deepEqual(T.notesDeRoute({ etapes: [e("bleue", true)], certaines: 1 }, { manque: 1 }), ["Blink\u00A0: il manque 1\u00A0pièce"]);
    assert.deepEqual(T.notesDeRoute({ etapes: [e("bleue"), e("boutique")], certaines: 2 }, { manque: 0 }), [], "arriver sur la boutique se voit au dessin de l’arrivée");
    const serre = { etapes: [e("serre"), e("vol_blink"), e("boutique"), e("bleue")], certaines: 4 };
    assert.deepEqual(T.notesDeRoute(serre, { manque: null }), ["Passe par la Serre, la Pie et la boutique"]);
    assert.deepEqual(T.notesDeRoute(serre, { manque: null, nom: "Vers la Serre" }), ["Passe par la Pie et la boutique"], "le nom du bouton le dit déjà");
  });

  it("une route annonce ce que coûtent les Pousses des autres, jamais la mienne", () => {
    const trace = { etapes: [e("bleue", false, "P1"), e("rouge", false, "P2"), e("bleue", false, "P3")], certaines: 2 };
    const joueurs = [{ id: "b", pseudo: "Léa", position: null, pieces: 4 }];
    const ici = (...cases: [string, string][]) => T.notesDeRoute(trace, { manque: null, moi, joueurs, pousses: cases.map(([caseId, joueurId], i) => ({ caseId, joueurId, stade: i === 0 ? 1 : 3, peage: i === 0 ? 3 : 8 })) });
    assert.deepEqual(ici(["P1", "b"]), ["Pousse de Léa\u00A0: −3\u00A0pièces", "Autre choix en route"]);
    assert.deepEqual(ici(["P1", "b"], ["P2", "b"]), ["2\u00A0Pousses\u00A0: −11\u00A0pièces", "Autre choix en route"], "chacune à son prix");
    assert.deepEqual(ici(["P1", "a"], ["P3", "b"]), ["Autre choix en route"], "la mienne, ou au-delà du choix suivant");
  });

  it("une route sûre annonce la Citerne et le duel de l’arrivée", () => {
    const joueurs = [{ id: "a", pseudo: "Moi", position: "P2", pieces: 12 }, { id: "b", pseudo: "Léa", position: "P2", pieces: 4 }, { id: "c", pseudo: "Tom", position: "P2", pieces: 30 }, { id: "d", pseudo: "Nina", position: "C0", pieces: 0 }];
    assert.deepEqual(T.notesDeRoute({ etapes: [e("bleue", false, "P2")], certaines: 1 }, { manque: null, moi, joueurs }), ["Duel contre Tom"], "l’occupant le plus riche");
    assert.deepEqual(T.notesDeRoute({ etapes: [e("citerne", false, "C0")], certaines: 1 }, { manque: null, moi, joueurs, citerne: 23 }), ["Tu vides la Citerne\u00A0: +23\u00A0pièces", "Duel contre Nina"]);
    assert.deepEqual(T.notesDeRoute({ etapes: [e("citerne", false, "C0"), e("bleue")], certaines: 2 }, { manque: null, moi, joueurs, citerne: 23 }), [], "passer sur la Citerne ne donne rien");
    assert.deepEqual(T.notesDeRoute({ etapes: [e("bleue", false, "P1"), e("bleue", false, "P2")], certaines: 1 }, { manque: null, moi, joueurs }), ["Autre choix en route"], "arrivée incertaine : pas de promesse");
  });

  it("aucun duel promis avant qu’ils soient ouverts, ni contre un joueur en veille ou pas encore entré", () => {
    const trace = { etapes: [e("bleue", false, "P2")], certaines: 1 };
    const tom = { id: "c", pseudo: "Tom", position: "P2", pieces: 30 };
    const lea = { id: "b", pseudo: "Léa", position: "P2", pieces: 4 };
    assert.deepEqual(T.notesDeRoute(trace, { manque: null, moi, joueurs: [tom], duels: false }), []);
    assert.deepEqual(T.notesDeRoute(trace, { manque: null, moi, joueurs: [{ ...tom, effets: ["veille"] }, lea] as never }), ["Duel contre Léa"]);
    assert.deepEqual(T.notesDeRoute(trace, { manque: null, moi, joueurs: [{ ...tom, effets: ["arrive_au_prochain_tour"] }] as never }), []);
  });

  it("la Graine reste visible, avec sa raison quand la case ne convient pas", () => {
    const plateau = { cases: [{ id: "P1", type: "bleue" }, { id: "P2", type: "rouge" }, { id: "P3", type: "chaos" }] } as unknown as Plateau;
    const pousses = [{ caseId: "P2", joueurId: "b", stade: 1, peage: 3 }] as const;
    assert.equal(T.raisonGraine(plateau, "P1", pousses), null);
    assert.match(T.raisonGraine(plateau, "P2", pousses)!, /déjà une Pousse/);
    assert.match(T.raisonGraine(plateau, "P3", pousses)!, /ni bleue ni rouge/);
    assert.equal(T.raisonGraine(null, "P3", pousses), null, "plateau inconnu : on ne dit rien de la case");
    const action = (deJaLance: boolean, ...objetsUtilisables: ("ancre" | "graine")[]) => ({ type: "mon_tour", objetsUtilisables, deJaLance }) as Extract<ActionAttendue, { type: "mon_tour" }>;
    assert.deepEqual(T.objetsDuTour(action(false, "ancre", "graine"), ["ancre", "graine"], null), [{ id: "ancre", raison: null }, { id: "graine", raison: null }]);
    assert.deepEqual(T.objetsDuTour(action(false), ["ancre", "graine"], "Non."), [{ id: "graine", raison: "Non." }], "les autres objets refusés restent cachés");
    assert.deepEqual(T.objetsDuTour(action(true, "graine"), ["graine"], null), []);
  });

  it("la boutique en passant annonce les cases qui restent, et rien à l’arrêt", () => {
    assert.equal(T.phraseApresStation(3), "Il te reste 3\u00A0cases après");
    assert.equal(T.phraseApresStation(1), "Il te reste 1\u00A0case après");
    assert.equal(T.phraseApresStation(0), null);
    assert.equal(T.phraseApresStation(null), null);
  });

  it("phrase_de_passage : combien de joueurs avant moi, au-delà du mini-jeu quand j’ai déjà joué", () => {
    const e = (joueurActifId: string, tour = 3) => etat({ joueurActifId, tour, reglages: { toursTotal: 8 } as EtatPublic["reglages"] });
    assert.equal(T.phrasePassage(e("j2"), "j1"), "Tu joues juste après");
    assert.equal(T.phrasePassage(e("j2"), "j3"), "Encore 2\u00A0joueurs avant toi");
    assert.equal(T.phrasePassage(e("j3"), "j1"), "Après le mini-jeu, 1\u00A0joueur avant toi");
    assert.equal(T.phrasePassage(e("j3"), "j2"), "Après le mini-jeu, tu commences");
    assert.equal(T.phrasePassage(e("j3", 8), "j2"), "Tu as joué ton dernier tour");
    assert.equal(T.phrasePassage(e("j1"), "j1"), null);
  });

  it("l’attente dit ce que fait le joueur dont c’est le tour", () => {
    const dit = (x: Partial<EtatPublic>) => T.phraseActivite(etat(x), "Léa");
    assert.equal(dit({ etape: "choix" }), "Léa va lancer son dé");
    assert.equal(dit({ etape: "deplacement", pasRestants: 3 }), "Léa avance, encore 3\u00A0cases");
    assert.equal(dit({ etape: "route" }), "Léa choisit sa route");
    assert.equal(dit({ etape: "blink", blinkPropose: { joueurId: "j1", prix: 20 } }), "Léa hésite devant le Blink");
    assert.equal(dit({ etape: "halte", halte: { joueurId: "j1", lieu: "pie", nom: "La Pie", caseId: "P3" } }), "Léa hésite devant la Pie");
    assert.equal(dit({ etape: "fin" }), "Au tour de Léa");
  });

  it("le Capitaine passe les autres, jamais lui-même", () => {
    const e = { joueurs: [{ id: "a", pseudo: "Léa" }, { id: "b", pseudo: "Tom" }, { id: "c", pseudo: "Nina" }, { id: "d", pseudo: "Sam" }] } as EtatPublic;
    assert.equal(T.aPasser(e, ["a"], "d"), "Léa");
    assert.equal(T.aPasser(e, ["a", "b"], "d"), "Léa et Tom");
    assert.equal(T.aPasser(e, ["a", "d"], "d"), null, "le serveur répondrait aussi pour lui");
    assert.equal(T.aPasser(e, ["a", "b", "c"], "d"), "3\u00A0joueurs");
    assert.equal(T.aPasser(e, ["d"], "d"), null);
  });

  it("rang_de_passage", () => {
    assert.equal(T.rangDePassage(etat(), "j1"), 2);
    assert.equal(T.rangDePassage(etat({ ordre: [] }), "j1"), null);
  });
});
