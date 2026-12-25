// Vues d’exemple du mini-jeu « Ça va sauter » pour /apercu : le cercle à 3 et à 8 joueurs, pseudos de 12 lettres compris.
import type { Astre, Couleur, EtatPublic, FaitSauter, JoueurSauter, MecheSauter, VueTeleCaVaSauter, VueTelephoneCaVaSauter } from "@blink/shared";
import { etatMiniJeu, joueurs } from "./fixtures";

const REGLE = "Trouve un mot qui contient les lettres de la bombe avant qu’elle saute.";
const TABLE: [string, Astre, Couleur][] = [
  ["Inès", "comete", "pomme"],
  ["Maximilienne", "anneau", "tomate"],
  ["Léa", "soleil", "mandarine"],
  ["Samir", "nuage", "lagon"],
  ["Papi Gérard", "croissant", "ciel"],
  ["Bot Lune", "fusee", "lune"],
  ["Tante Odette", "satellite", "lilas"],
  ["Christophine", "caillou", "rose"],
];
const LETTRES = ["ACEILNOR", "ACEIMNRST", "AEILMRSTU", "AEIORT", "", "AEILOU", "AENRST", "ACEILMNORST"];

export function etatCaVaSauter(nombre: number, sous: "intro" | "jeu" | "resultats" = "jeu"): EtatPublic {
  const etat = etatMiniJeu(sous);
  const modele = joueurs(1)[0]!;
  const js = TABLE.slice(0, nombre).map(([pseudo, astre, couleur], i) => ({ ...modele, id: `j${i + 1}`, pseudo, astre, couleur, rang: i + 1 }));
  return { ...etat, joueurs: js, classement: js.map((j) => j.id), miniJeu: etat.miniJeu && { ...etat.miniJeu, id: "ca-va-sauter", nom: "Ça va sauter", regle: REGLE } };
}

const cercle = (vies: number[]): JoueurSauter[] =>
  vies.map((v, i) => ({ joueurId: `j${i + 1}`, vies: v, place: v ? null : vies.length - vies.slice(0, i).filter((x) => !x).length, points: 17 - 2 * i, mots: 9 - i, lettres: LETTRES[i] ?? "" }));

type Jeu = Extract<VueTeleCaVaSauter, { etape: "jeu" }>;
const MANCHE = { numero: 1, titre: "Manche 1", double: false };
const DERNIERE = { numero: 3, titre: "Dernière manche", double: true };
/** Une mèche arrêtée là où on veut la regarder : elle brûlerait en un an. */
const mecheA = (reste: number): MecheSauter => ({ reste, debutA: Date.now(), finA: Date.now() + (reste > 0 ? 3.2e10 : 0) });
const jeu = (vies: number[], x: Partial<Jeu>): Jeu => ({ etape: "jeu", mode: "tour", manche: MANCHE, tour: 14, joueurs: cercle(vies), actifId: "j2", lettres: "TAB", frappe: "", fait: null, meche: x.mode && x.mode !== "tour" ? null : mecheA(0.8), duel: vies.filter((n) => n > 0).length === 2, ...x });
const HUIT = [2, 1, 3, 2, 0, 1, 2, 2];

export function vuesTeleSauter() {
  return {
    intro: { etape: "intro", regle: REGLE, exemple: { lettres: "TAB", mot: "TABLEAU" } },
    depart: jeu([2, 2, 2, 2, 2, 2, 2, 2], { mode: "depart", manche: DERNIERE }),
    trois: jeu([2, 1, 3], { frappe: "ETABLISS" }),
    double: jeu([1, 1, 1], { mode: "depart", manche: DERNIERE, actifId: "j1" }),
    calme: jeu(HUIT, { actifId: "j3", meche: mecheA(0.86) }),
    inquiet: jeu(HUIT, { actifId: "j3", frappe: "ETAB", meche: mecheA(0.42) }),
    panique: jeu(HUIT, { actifId: "j3", frappe: "ETABLISSEM", meche: mecheA(0.13) }),
    dedans: jeu(HUIT, { actifId: "j3", frappe: "ETABLISSEMENT", meche: mecheA(0) }),
    froid: jeu([1, 1, 1, 1, 0, 1, 1, 1], { actifId: "j4", tour: 15, lettres: "GEU", fait: { n: 34, type: "valide", joueurId: "j3", mot: "ETABLISSEMENT", vie: false, inExtremis: true } }),
    duel: jeu([0, 1, 0, 0, 0, 1, 0, 0], { actifId: "j6", frappe: "TABOU", meche: mecheA(0.2), manche: DERNIERE }),
    huit: jeu(HUIT, { frappe: "CONSTITUTIONNELLEMENTABCD", meche: mecheA(0.12), actifId: "j3" }),
    refus: jeu(HUIT, { manche: DERNIERE, frappe: "TABLO", meche: mecheA(0.4), actifId: "j7", fait: { n: 31, type: "refus", joueurId: "j7", mot: "TABLO", raison: "inconnu" } }),
    boum: jeu([2, 1, 3, 2, 0, 0, 2, 2], { mode: "boum", actifId: "j6", fait: { n: 32, type: "boum", joueurId: "j6", elimine: true } }),
    vie: jeu([2, 2, 3, 2, 0, 1, 2, 2], { actifId: "j3", lettres: "GEU", fait: { n: 33, type: "valide", joueurId: "j2", mot: "TABOURET", vie: true, inExtremis: false } }),
    manche: {
      etape: "manche",
      manche: MANCHE,
      gagnantId: "j2",
      joueurs: cercle([0, 1, 0, 0, 0, 0, 0, 0]),
      gains: [["j2", 8], ["j3", 7], ["j1", 6], ["j7", 5], ["j8", 4], ["j4", 3], ["j6", 2], ["j5", 0]].map(([joueurId, gain]) => ({ joueurId: String(joueurId), gain: Number(gain), mots: Number(gain) })),
      derniere: false,
    },
    temps: {
      etape: "manche",
      manche: DERNIERE,
      gagnantId: "j2",
      joueurs: cercle([1, 1, 0]),
      gains: [{ joueurId: "j2", gain: 6, mots: 3 }, { joueurId: "j1", gain: 4, mots: 2 }, { joueurId: "j3", gain: 2, mots: 1 }],
      derniere: true,
    },
    resultats: {
      etape: "resultats",
      classement: [["j2", 22, 19, "ETABLISSEMENT"], ["j3", 19, 17, "CHRYSANTHEMES"], ["j1", 15, 14, "TABOURET"], ["j7", 11, 12, "MONTAGNE"], ["j8", 8, 8, "PLAGE"], ["j4", 5, 7, "OURSON"], ["j6", 2, 4, "GRENIER"], ["j5", 0, 0, ""]].map(([joueurId, points, mots, plusLong]) => ({
        joueurId: String(joueurId),
        points: Number(points),
        mots: Number(mots),
        plusLong: String(plusLong),
        sangFroid: joueurId === "j3" ? 4 : 0,
      })),
      issue: { gagnant: true, departage: null },
    },
  } satisfies Record<string, VueTeleCaVaSauter>;
}

type JeuTel = Extract<VueTelephoneCaVaSauter, { etape: "jeu" }>;
const tel = (x: Partial<JeuTel>): JeuTel => ({ etape: "jeu", manche: MANCHE, tour: 14, aMoi: false, actifId: "j2", avantMoi: 3, lettres: "TAB", vies: 2, place: null, points: 5, lettresFaites: "ACEILNOR", fait: null, meche: mecheA(0.7), duel: false, ...x });
const refus: FaitSauter = { n: 31, type: "refus", joueurId: "j1", mot: "TABLO", raison: "inconnu" };

export function vuesTelephoneSauter() {
  return {
    attente: tel({ fait: { n: 30, type: "valide", joueurId: "j1", mot: "TABOURET", vie: false, inExtremis: false } }),
    boum: tel({ vies: 1, avantMoi: 1, lettresFaites: "AEST", fait: { n: 32, type: "boum", joueurId: "j1", elimine: false } }),
    depart: tel({ actifId: "j1", avantMoi: 1, lettresFaites: "" }),
    double: tel({ manche: DERNIERE, avantMoi: 4, vies: 1 }),
    juste: tel({ avantMoi: 1, meche: mecheA(0.42) }),
    panique: tel({ aMoi: true, actifId: "j1", avantMoi: 0, meche: mecheA(0.13) }),
    dedans: tel({ aMoi: true, actifId: "j1", avantMoi: 0, meche: mecheA(0) }),
    clavier: tel({ aMoi: true, actifId: "j1", avantMoi: 0 }),
    refus: tel({ aMoi: true, actifId: "j1", avantMoi: 0, fait: refus }),
    elimine: tel({ vies: 0, avantMoi: null, place: 5, fait: { n: 33, type: "boum", joueurId: "j1", elimine: true } }),
    manche: { etape: "manche", manche: MANCHE, place: 3, gain: 6, mots: 2, points: 11, derniere: false },
    resultats: { etape: "resultats", rang: 3, points: 15, mots: 14, plusLong: "TABOURET", sangFroid: 2, issue: { gagnant: true, departage: null } },
  } satisfies Record<string, VueTelephoneCaVaSauter>;
}
