// Scénarios de /apercu sur les plateaux du lobby : le choix du Capitaine, la carte et les routes de chacun.

import { navettesOuvertesAuTour, nouveautesOuvertes, plateauParId, tournesolAuTour, type ActionAttendue, type AttractionPublique, type ChoixPlateau, type EtatPublic } from "@blink/shared";
import { OBJET } from "../lib/libelles";
import { etatLobby, etatTour, privePour } from "./fixtures";
import type { ScenarioTel, ScenarioTele } from "./scenarios";

const REGLAGES = { dureeMinutes: 90, toursTotal: 11, modeTest: false } as const;

const auLobby = (plateau: ChoixPlateau, reglages: Partial<EtatPublic["reglages"]> = {}): EtatPublic => {
  const e = etatLobby();
  // « Au hasard » est tiré dès le choix : l’état porte déjà un vrai plateau.
  return { ...e, reglages: { ...REGLAGES, plateau, ...reglages }, plateau: { ...e.plateau, id: plateau === "hasard" ? "port-brume" : plateau } };
};

/** Où sont les six joueurs de l’exemple : une place par joueur, jamais deux fois la même case. */
const PLACES: Record<string, readonly string[]> = {
  potager: ["P04", "P08", "P17", "CO1", "P12", "P01"],
  "port-brume": ["P03", "P07", "P17", "J2", "P14", "P01"],
};

/** Une partie au tour 9 sur 11, tout est ouvert. Ce que le plateau n’a pas ne figure pas dans l’état, comme au serveur. */
function enPartie(id: "potager" | "port-brume", e: EtatPublic, caseBlink: string, places: Record<string, string> = {}, tour = 9): EtatPublic {
  const plateau = plateauParId(id)!;
  const commun = { id, caseBlink, prixBlink: e.plateau.prixBlink, nouveautes: nouveautesOuvertes(tour, REGLAGES.toursTotal, plateau) };
  return {
    ...e,
    tour,
    reglages: { ...REGLAGES, plateau: id },
    joueurs: e.joueurs.map((j, i) => ({ ...j, position: places[j.id] ?? PLACES[id]![i]! })),
    plateau: id === "potager"
      ? { ...commun, navetteOuverte: 0, navettesOuvertes: [], tournesol: { cote: tournesolAuTour(tour), prix: 5 }, citerne: 17, peage: 3, pousses: [{ caseId: "P06", joueurId: "j3", stade: 3, peage: 8 }, { caseId: "P21", joueurId: "j1", stade: 1, peage: 3 }, { caseId: "P13", joueurId: "j2", stade: 2, peage: 5 }] }
      : { ...commun, navetteOuverte: navettesOuvertesAuTour(tour, 1)[0]!, navettesOuvertes: navettesOuvertesAuTour(tour, 2) },
  };
}

const jeSuis = (joueurId: string, actionAttendue: ActionAttendue = { type: "attente" }) => () => privePour({ joueurId, estCapitaine: joueurId === "j1", actionAttendue });
const jeJoue: ActionAttendue = { type: "mon_tour", objetsUtilisables: ["de_double", "bouclier"], deJaLance: false };

// Libellés écrits par `libelleChemin` (apps/server, route-moteur.ts) pour ces cases-là.
const FOURCHE_POTAGER: ActionAttendue = {
  type: "route",
  choix: [
    { direction: "P05", chemin: ["P05", "P06", "P07", "P08", "P09"], libelle: "Route principale · vers le Potager · 5 cases · passe par la boutique" },
    { direction: "CS1", chemin: ["CS1", "CS2", "C0", "CE1", "CE2"], libelle: "Vers la Clairière · 5 cases" },
  ],
  parDefaut: "CS1",
};
const FOURCHE_TOURNESOL: ActionAttendue = {
  type: "route",
  choix: [
    { direction: "CE1", chemin: ["CE1", "CE2", "P11", "P12"], libelle: "Vers la Serre · 4 cases · passe par la Serre", aiguillage: "est" },
    { direction: "CO1", chemin: ["CO1", "CO2", "P17", "P18"], libelle: "Tourner le Tournesol · vers la Cueillette · 4 cases · passe par la boutique", prix: 5, aiguillage: "ouest" },
  ],
  parDefaut: "CE1",
};
const FOURCHE_NAVETTE: ActionAttendue = {
  type: "route",
  choix: [
    { direction: "P04", chemin: ["P04", "P05", "P06", "P07"], libelle: "Route principale · vers le quai des Lanternes · 4 cases · passe par la boutique" },
    { direction: "P10", chemin: ["P10", "P11", "P12", "P13"], libelle: "Navette vers les Lanternes · vers le quai des Lanternes · 4 cases · passe par le Blink" },
  ],
  parDefaut: "P10",
};
const FOURCHE_JETEE: ActionAttendue = {
  type: "route",
  choix: [
    { direction: "P13", chemin: ["P13", "P14", "P15", "P16", "P17"], libelle: "Route principale · vers le quai aux Caisses · 5 cases · passe par le Blink" },
    { direction: "J1", chemin: ["J1", "J2", "J3", "J4", "J5"], libelle: "Vers la jetée de la Pie · 5 cases · passe par la Pie" },
  ],
  parDefaut: "P13",
};

const A_LA_SERRE: AttractionPublique = { id: "serre", joueurId: "j1", finA: null, nom: "La Serre", consigne: "Achète une Graine à planter", options: [{ id: "graine", libelle: "Une Graine", detail: "Qui passe sur ta Pousse te paie 3 pièces, puis 5, puis 8", prix: 5, disponible: true }] };

/** Une page ouverte hier, un serveur mis à jour depuis : elle ne connaît pas ce plateau. */
const inconnu = (e: EtatPublic): EtatPublic => ({ ...e, plateau: { ...e.plateau, id: "plateau-de-demain" } });

export const SCENARIOS_PLATEAUX: Record<string, ScenarioTele | ScenarioTel> = {
  "tele-lobby-potager": { type: "tele", titre: "Télé : lobby, Potager de Saturne, la ligne la plus longue", etat: () => auLobby("potager", { dureeMinutes: 120, toursTotal: 14, preset: "competition" }) },
  "tele-lobby-port": { type: "tele", titre: "Télé : lobby, Port-Brume", etat: () => auLobby("port-brume") },
  "tele-lobby-saturne": { type: "tele", titre: "Télé : lobby, Grand Saturne", etat: () => auLobby("potager-saturne") },
  "tele-lobby-hasard": { type: "tele", titre: "Télé : lobby, plateau au hasard", etat: () => auLobby("hasard") },
  "tel-attente-plateau-capitaine": { type: "tel", titre: "Téléphone : à bord, le plateau du Capitaine", etat: () => auLobby("potager"), prive: () => privePour() },
  "tel-attente-plateau-choix": { type: "tel", titre: "Téléphone : à bord, le Capitaine choisit le plateau", etat: () => auLobby("port-brume"), prive: () => privePour(), toucher: ["Réglages\u00A0: Port-Brume · 90 min · Fête"] },
  "tel-attente-plateau-saturne": { type: "tel", titre: "Téléphone : à bord, le Capitaine choisit Grand Saturne", etat: () => auLobby("potager-saturne"), prive: () => privePour(), toucher: ["Réglages\u00A0: Grand Saturne · 90 min · Fête"] },
  "tel-attente-plateau": { type: "tel", titre: "Téléphone : à bord, le plateau choisi par un autre", etat: () => auLobby("port-brume"), prive: () => privePour({ estCapitaine: false, joueurId: "j2" }) },
  "tel-attente-plateau-hasard": { type: "tel", titre: "Téléphone : à bord, le plateau au hasard", etat: () => auLobby("hasard"), prive: () => privePour({ estCapitaine: false, joueurId: "j2" }) },

  "tel-potager-carte": { type: "tel", titre: "Téléphone : Potager de Saturne, la carte", etat: () => enPartie("potager", etatTour("choix", "j1"), "P11", { j1: "P08", j2: "P04", j3: "P02" }), prive: jeSuis("j3") },
  "tel-potager-mon-tour": { type: "tel", titre: "Téléphone : Potager de Saturne, à toi de jouer", etat: () => enPartie("potager", etatTour("choix", "j1"), "P11"), prive: jeSuis("j1", jeJoue) },
  "tel-potager-route": { type: "tel", titre: "Téléphone : Potager de Saturne, route principale ou Clairière", etat: () => enPartie("potager", etatTour("route", "j1", { pasRestants: 5 }), "P11"), prive: jeSuis("j1", FOURCHE_POTAGER) },
  "tel-potager-route-tournesol": { type: "tel", titre: "Téléphone : Potager de Saturne, tourner le Tournesol", etat: () => enPartie("potager", etatTour("route", "j2", { pasRestants: 4 }), "P19", { j2: "C0" }), prive: jeSuis("j2", FOURCHE_TOURNESOL) },
  "tel-potager-serre": {
    type: "tel",
    titre: "Téléphone : Potager de Saturne, la Serre et le péage d’une Pousse qui grandit",
    etat: () => enPartie("potager", etatTour("attraction", "j1", { attraction: A_LA_SERRE, pasRestants: 2 }), "P19", { j1: "P11" }),
    prive: jeSuis("j1", { type: "attraction", attraction: A_LA_SERRE }),
  },
  "tel-potager-graine": {
    type: "tel",
    titre: "Téléphone : Potager de Saturne, planter une Graine",
    etat: () => enPartie("potager", etatTour("choix", "j1"), "P19", { j1: "P03" }),
    prive: () => privePour({ inventaire: ["graine"], actionAttendue: { type: "mon_tour", objetsUtilisables: ["graine"], deJaLance: false } }),
    toucher: [`Graine. ${OBJET.graine.effet}`],
  },
  "tel-port-carte": { type: "tel", titre: "Téléphone : Port-Brume, la carte et ses navettes", etat: () => enPartie("port-brume", etatTour("choix", "j1"), "P12", { j3: "P01", j6: "P21" }, 10), prive: jeSuis("j3") },
  "tel-port-mon-tour": { type: "tel", titre: "Téléphone : Port-Brume, à toi de jouer, une navette à portée", etat: () => enPartie("port-brume", etatTour("choix", "j1"), "P12", { j1: "P02" }, 10), prive: jeSuis("j1", jeJoue) },
  "tel-port-route": { type: "tel", titre: "Téléphone : Port-Brume, route principale ou navette", etat: () => enPartie("port-brume", etatTour("route", "j1", { pasRestants: 4 }), "P12", {}, 10), prive: jeSuis("j1", FOURCHE_NAVETTE) },
  "tel-port-route-jetee": { type: "tel", titre: "Téléphone : Port-Brume, route principale ou jetée de la Pie", etat: () => enPartie("port-brume", etatTour("route", "j3", { pasRestants: 5 }), "P17", { j3: "P12", j5: "P20" }, 10), prive: jeSuis("j3", FOURCHE_JETEE) },

  "tel-inconnu-mon-tour": { type: "tel", titre: "Téléphone : plateau inconnu, à toi de jouer sans carte", etat: () => inconnu(enPartie("potager", etatTour("choix", "j1"), "P11")), prive: () => privePour({ inventaire: ["graine", "bouclier"], actionAttendue: { type: "mon_tour", objetsUtilisables: ["bouclier"], deJaLance: false } }) },
  "tel-inconnu-attente": { type: "tel", titre: "Téléphone : plateau inconnu, au tour d’un autre", etat: () => inconnu(enPartie("potager", etatTour("choix", "j3"), "P11")), prive: jeSuis("j2") },
  "tel-inconnu-route": { type: "tel", titre: "Téléphone : plateau inconnu, choisir une route sans carte", etat: () => inconnu(enPartie("potager", etatTour("route", "j1", { pasRestants: 5 }), "P11")), prive: jeSuis("j1", FOURCHE_POTAGER) },
};
