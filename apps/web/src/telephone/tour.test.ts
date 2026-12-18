import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionAttendue, EtatPrive, EtatPublic } from "@blink/shared";

const T = (await import(new URL("./tour.ts", import.meta.url).href)) as typeof import("./tour");

const etat = (surcharge: Partial<EtatPublic> = {}) =>
  ({ phase: "tour_joueur", joueurActifId: "j1", etape: "choix", pasRestants: null, ordre: ["j2", "j1", "j3"], ...surcharge }) as unknown as EtatPublic;
const prive = (joueurId: string, a: ActionAttendue) => ({ joueurId, actionAttendue: a, inventaire: [] }) as unknown as EtatPrive;

const monTour: ActionAttendue = { type: "mon_tour", objetsUtilisables: ["bouclier"], deJaLance: false };
const route: ActionAttendue = { type: "route", choix: [{ direction: "P6", libelle: "Continuer", chemin: ["P6", "P7", "P8"] }, { direction: "Q1", libelle: "Raccourci", chemin: ["Q1", "Q2"] }], parDefaut: "P6" };

describe("téléphone au tour par tour", () => {
  it("pas_d_action_hors_de_mon_tour : un téléphone non actif ne reçoit aucune action de tour", () => {
    for (const a of [monTour, route, { type: "blink", prix: 20, peutPayer: true } as ActionAttendue, { type: "station", offres: [], achatsRestants: 1 } as ActionAttendue, { type: "cible", objet: "ancre", ciblesPossibles: [] } as ActionAttendue]) {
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

  it("route_affiche_prochaine_case : le choix envoie la prochaine case, pas la case d’arrivée", () => {
    const choix = T.choixDeRoute(route as Extract<ActionAttendue, { type: "route" }>);
    assert.deepEqual(choix.map((c) => c.prochaineCase), ["P6", "Q1"]);
    assert.deepEqual(choix.map((c) => c.parDefaut), [true, false]);
    assert.deepEqual(choix.map((c) => c.etapes), [3, 2]);
    assert.deepEqual(T.actionChoisirRoute(choix[1]!), { type: "choisir_route", direction: "Q1" });
  });

  it("rang_de_passage", () => {
    assert.equal(T.rangDePassage(etat(), "j1"), 2);
    assert.equal(T.rangDePassage(etat({ ordre: [] }), "j1"), null);
  });
});
