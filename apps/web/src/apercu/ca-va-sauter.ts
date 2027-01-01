// Vues d’exemple du mini-jeu « Ça va sauter » pour /apercu : une par palier de tension, à 3 et à 10 joueurs, pseudos de 12 lettres
// compris, puis le duel, l’explosion et l’essai.
import type { Astre, Couleur, EtatPublic, FaitSauter, JoueurSauter, VueTeleCaVaSauter, VueTelephoneCaVaSauter } from "@blink/shared";
import { etatMiniJeu, joueurs } from "./fixtures";

const REGLE = "Une seule vie\u00a0: quand la bombe est chez toi, tape un mot qui contient ses lettres avant qu’elle saute.";
const TABLE: [string, Astre, Couleur][] = [
  ["Inès", "comete", "pomme"],
  ["Maximilienne", "anneau", "tomate"],
  ["Léa", "soleil", "mandarine"],
  ["Samir", "nuage", "lagon"],
  ["Papi Gérard", "croissant", "ciel"],
  ["Bot Lune", "fusee", "lune"],
  ["Tante Odette", "satellite", "lilas"],
  ["Christophine", "caillou", "rose"],
  ["Marie-Pierre", "soucoupe", "canard"],
  ["Jean-Baptist", "ballon", "caramel"],
];

export function etatCaVaSauter(nombre: number, sous: "intro" | "jeu" | "resultats" = "jeu"): EtatPublic {
  const etat = etatMiniJeu(sous);
  const modele = joueurs(1)[0]!;
  const js = TABLE.slice(0, nombre).map(([pseudo, astre, couleur], i) => ({ ...modele, id: `j${i + 1}`, pseudo, astre, couleur, rang: i + 1 }));
  return { ...etat, joueurs: js, classement: js.map((j) => j.id), miniJeu: etat.miniJeu && { ...etat.miniJeu, id: "ca-va-sauter", nom: "Ça va sauter", regle: REGLE } };
}

/** `sautes` : les numéros des joueurs éliminés, du premier au dernier. */
const cercle = (nombre: number, sautes: number[] = []): JoueurSauter[] =>
  Array.from({ length: nombre }, (_, i) => ({ joueurId: `j${i + 1}`, place: sautes.includes(i + 1) ? nombre - sautes.indexOf(i + 1) : null, mots: 9 - i }));

type Jeu = Extract<VueTeleCaVaSauter, { etape: "jeu" }>;
const jeu = (table: JoueurSauter[], x: Partial<Jeu>): Jeu => ({ etape: "jeu", mode: "tour", tour: 14, joueurs: table, actifId: "j3", lettres: "TAB", frappe: "", fait: null, tension: 0.12, combo: 0, duel: table.filter((j) => j.place === null).length === 2, entrainement: false, souffle: null, ...x });
const DIX = cercle(10, [5]);

export function vuesTeleSauter() {
  return {
    intro: { etape: "intro", regle: REGLE, exemple: { lettres: "TAB", mot: "TABLEAU" } },
    depart: jeu(cercle(10), { mode: "depart", lettres: "", tension: 0 }),
    calme: jeu(DIX, { tension: 0.14 }),
    inquiet: jeu(DIX, { frappe: "ETAB", tension: 0.44 }),
    avantMue: jeu(DIX, { frappe: "ETAB", tension: 0.52 }),
    mue: jeu(DIX, { frappe: "ETABL", tension: 0.56 }),
    alerte: jeu(DIX, { frappe: "ETABLISS", tension: 0.68, combo: 4 }),
    panique: jeu(DIX, { frappe: "ETABLISSEM", tension: 0.95, actifId: "j4" }),
    trois: jeu(cercle(3), { frappe: "ETABLISSEMENTS", tension: 0.9, actifId: "j1" }),
    quatre: jeu(cercle(4), { frappe: "TABOURET", tension: 0.88, actifId: "j2", lettres: "TAB", combo: 6 }),
    dix: jeu(DIX, { frappe: "CONSTITUTIONNELLEMENTABCD", tension: 0.97, actifId: "j6", lettres: "MEN" }),
    refus: jeu(DIX, { frappe: "TABLO", tension: 0.6, actifId: "j7", fait: { n: 31, type: "refus", joueurId: "j7", mot: "TABLO", raison: "inconnu", lettres: "TAB" } }),
    manque: jeu(cercle(3), { frappe: "TROUVER", lettres: "OUR", tension: 0.4, actifId: "j2", fait: { n: 31, type: "refus", joueurId: "j2", mot: "TROUVER", raison: "lettres", lettres: "OUR" } }),
    ouf: jeu(DIX, { actifId: "j4", tour: 15, lettres: "GEU", tension: 0.86, fait: { n: 34, type: "valide", joueurId: "j3", mot: "ETABLISSEMENT", inExtremis: true } }),
    souffle: jeu(DIX, { frappe: "ET", tension: 0.5, souffle: { n: 7, joueurId: "j5" } }),
    boum: jeu(cercle(10, [5, 6]), { mode: "boum", actifId: "j6", tension: 0.96, fait: { n: 32, type: "boum", joueurId: "j6", elimine: true, exemple: "ETABLISSEMENT" } }),
    boumTrois: jeu(cercle(3, [1]), { mode: "boum", actifId: "j1", tension: 0.96, fait: { n: 32, type: "boum", joueurId: "j1", elimine: true, exemple: "TABOU" } }),
    annonceDuel: jeu(cercle(10, [5, 6, 1, 3, 8, 4, 9, 10]), { mode: "depart", lettres: "", tension: 0, actifId: "j2" }),
    duel: jeu(cercle(10, [5, 6, 1, 3, 8, 4, 9, 10]), { actifId: "j7", frappe: "TABOU", tension: 0.9, combo: 3 }),
    essai: jeu(cercle(4), { frappe: "TA", tension: 0.4, entrainement: true, actifId: "j2" }),
    essaiBoum: jeu(cercle(4), { mode: "boum", tension: 0.9, entrainement: true, actifId: "j4", fait: { n: 9, type: "boum", joueurId: "j4", elimine: false, exemple: "TABLEAU" } }),
    resultats: {
      etape: "resultats",
      classement: [["j2", 19, "ETABLISSEMENT"], ["j3", 17, "CHRYSANTHEMES"], ["j1", 14, "TABOURET"], ["j7", 12, "MONTAGNE"], ["j8", 8, "PLAGE"], ["j4", 7, "OURSON"], ["j9", 6, "JARDIN"], ["j6", 4, "GRENIER"], ["j10", 2, "LUNE"], ["j5", 0, ""]].map(([joueurId, mots, plusLong]) => ({
        joueurId: String(joueurId),
        mots: Number(mots),
        plusLong: String(plusLong),
        sangFroid: joueurId === "j3" ? 4 : 0,
      })),
      issue: { gagnant: true, departage: null },
    },
  } satisfies Record<string, VueTeleCaVaSauter>;
}

type JeuTel = Extract<VueTelephoneCaVaSauter, { etape: "jeu" }>;
const tel = (x: Partial<JeuTel>): JeuTel => ({ etape: "jeu", mode: "tour", tour: 14, actifId: "j2", lettres: "TAB", frappe: "", fait: null, tension: 0.12, combo: 0, duel: false, entrainement: false, aMoi: false, avantMoi: 3, place: null, mots: 4, debout: 7, souffles: 0, ...x });
const aMoi = { aMoi: true, actifId: "j1", avantMoi: 0 } as const;
const refus: FaitSauter = { n: 31, type: "refus", joueurId: "j1", mot: "TABLO", raison: "inconnu", lettres: "TAB" };

export function vuesTelephoneSauter() {
  return {
    intro: { etape: "intro", regle: REGLE },
    depart: tel({ mode: "depart", lettres: "", actifId: "j1", debout: 10, tension: 0 }),
    attente: tel({ frappe: "ETABLISS", tension: 0.4 }),
    juste: tel({ avantMoi: 1, tension: 0.62 }),
    clavier: tel({ ...aMoi }),
    alerte: tel({ ...aMoi, tension: 0.68 }),
    panique: tel({ ...aMoi, tension: 0.95 }),
    refus: tel({ ...aMoi, fait: refus, tension: 0.5 }),
    boum: tel({ mode: "boum", tension: 0.95, fait: { n: 32, type: "boum", joueurId: "j2", elimine: true, exemple: "ETABLISSEMENT" } }),
    elimine: tel({ place: 6, avantMoi: null, frappe: "ETABLISS", tension: 0.7, souffles: 3 }),
    essai: tel({ ...aMoi, entrainement: true, debout: 4, tension: 0.3 }),
    resultats: { etape: "resultats", rang: 3, mots: 14, plusLong: "ANTICONSTITUTIONNELLEMENT", sangFroid: 2, issue: { gagnant: true, departage: null } },
  } satisfies Record<string, VueTelephoneCaVaSauter>;
}
