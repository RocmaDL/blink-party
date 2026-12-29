// Vues d’exemple de « La roulette à tartes » pour /apercu : trois et huit joueurs, chaque moment du téléphone, et la vue de
// secours de la télé.
import { ASTRES, COULEURS, ROULETTE_VIES, type Couleur, type EtatPublic, type JoueurRoulette, type VerdictRoulette, type VueTeleRoulette, type VueTelephoneRoulette } from "@blink/shared";
import { etatMiniJeu, joueurs } from "./fixtures";

const PSEUDOS = ["Maximilienne", "Tom", "Anne-Sophie!", "Wilhelmina M", "Léa", "Konstantinos", "Mohammed-Ali", "Bot Orion"];
const REGLE = "Vise la personne de ton choix, ou toi\u00a0: tarte ou confettis, personne ne sait ce qui va sortir.";
const MANCHE = { numero: 1, titre: "Manche 1" };
/** Les dix dernières secondes : le compte à rebours paraît. */
const FIN = () => ({ finA: Date.now() + 9_000 });

export function etatRoulette(sous: "intro" | "jeu" | "resultats", n = 8): EtatPublic {
  const base = etatMiniJeu(sous);
  const js = PSEUDOS.slice(0, n).map((pseudo, i) => ({ ...joueurs()[i % 6]!, id: `j${i + 1}`, pseudo, astre: ASTRES[i]!, couleur: (Object.keys(COULEURS) as Couleur[])[i]!, estBot: i === 7, connecte: true }));
  return { ...base, joueurs: js, classement: js.map((j) => j.id), miniJeu: base.miniJeu && { ...base.miniJeu, id: "roulette-a-tartes", nom: "La roulette à tartes", regle: REGLE } };
}

const joueur = (joueurId: string, viesMax: number, surcharge: Partial<JoueurRoulette> = {}): JoueurRoulette => ({ joueurId, vies: viesMax, viesMax, points: 0, gadgets: [], ficele: false, tartes: 0, serie: null, ...surcharge });

const table = (n: number): JoueurRoulette[] => {
  const etats: Partial<JoueurRoulette>[] = [
    { points: 180, gadgets: ["loupe", "double_creme", "ficelle"] },
    { points: 240, vies: 1, tartes: 1 },
    { points: 90, ficele: true },
    { points: 60 },
    { points: 130, vies: 1, tartes: 1 },
    { points: 20 },
    { points: 75, vies: 1, tartes: 1 },
    { points: 310 },
  ];
  return Array.from({ length: n }, (_, i) => joueur(`j${i + 1}`, ROULETTE_VIES, etats[i]));
};

type JeuTel = Extract<VueTelephoneRoulette, { etape: "jeu" }>;
type JeuTele = Extract<VueTeleRoulette, { etape: "jeu" }>;

/** Un écran du téléphone de j1, sauf si `moi` en dit autrement. */
function tel(n: number, surcharge: Partial<Omit<JeuTel, "moi">> & { moi?: Partial<JoueurRoulette> } = {}): JeuTel {
  const { moi: mien, ...reste } = surcharge;
  const js = table(n).map((j) => (j.joueurId === "j1" ? { ...j, ...mien } : j));
  const moi = js[0]!;
  return {
    etape: "jeu", mode: "choix", manche: MANCHE, coup: 12, actifId: "j1", moi, aMoi: (reste.actifId ?? "j1") === "j1", cibles: [...js.slice(1).filter((j) => j.vies > 0).map((j) => j.joueurId), "j1"],
    vu: null, pari: null, peutParier: false, finA: Date.now() + 42_000, dureeMs: 60_000, gain: 0, joueurs: js, cibleId: null, cibleChoisie: false, gadget: null, doubleCreme: false, verdict: null, gainSoi: 100, gadgetsPermis: true, ...reste,
  };
}
const pari = (n: number, s: Parameters<typeof tel>[1] = {}) => tel(n, { actifId: "j2", peutParier: true, ...s });
const verdict = (v: Partial<VerdictRoulette>): VerdictRoulette => ({ projectile: "tarte", tireurId: "j2", cibleId: "j1", degats: v.projectile === "confettis" ? 0 : 1, elimine: false, rejoue: false, gains: [], paris: [], revenantId: null, ...v });
const fin = (v: Partial<VerdictRoulette>, s: Parameters<typeof tel>[1] = {}) => tel(8, { mode: "verdict", actifId: v.tireurId ?? "j2", cibleId: v.cibleId ?? "j1", verdict: verdict(v), ...s });

export function vuesRoulette() {
  const issue = { gagnant: true, departage: null };
  const telephone = {
    intro: { etape: "intro", regle: REGLE },
    charge: tel(8, { mode: "charge", actifId: "j2" }),
    tour: tel(8),
    "tour-fin": tel(8, FIN()),
    "tour-sans-permis": tel(4, { gadgetsPermis: false, manche: { numero: 2, titre: "Dernière fournée" } }),
    vise: tel(8, { aMoi: false, cibleChoisie: true, ...FIN() }),
    "tour-trois": tel(3, { moi: { gadgets: ["serviette"] } }),
    "tour-six": tel(6, { moi: { gadgets: ["gouteur", "loupe"], ficele: false } }),
    "tour-sans-gadget": tel(5, { moi: { gadgets: [] } }),
    "tour-loupe": tel(8, { vu: "tarte", doubleCreme: true, moi: { gadgets: ["double_creme", "ficelle"] } }),
    pari: pari(8),
    "pari-derniers": pari(8, { cibleChoisie: true, ...FIN() }),
    "pari-fait": pari(8, { pari: "confettis" }),
    "pari-elimine": pari(8, { moi: { vies: 0, serie: 1, tartes: 2, gadgets: [] } }),
    "pari-perdu": pari(8, { pari: "tarte", moi: { vies: 0, serie: null, tartes: 2, gadgets: [] } }),
    loupe: tel(8, { mode: "gadget", vu: "tarte", gadget: { type: "loupe", victimeId: null, montre: null } }),
    "gadget-loupe-autre": tel(8, { mode: "gadget", actifId: "j3", gadget: { type: "loupe", victimeId: null, montre: null } }),
    "gadget-gouteur": tel(8, { mode: "gadget", actifId: "j2", gadget: { type: "gouteur", victimeId: null, montre: "confettis" } }),
    ficelle: tel(8, { mode: "gadget", actifId: "j7", gadget: { type: "ficelle", victimeId: "j1", montre: null }, moi: { ficele: true } }),
    tir: tel(8, { mode: "tir", actifId: "j2", cibleId: "j4", pari: "tarte" }),
    "tir-moi": tel(8, { mode: "tir", actifId: "j2", cibleId: "j1", pari: "confettis" }),
    entarte: fin({ paris: [{ joueurId: "j1", juste: true }] }, { moi: { vies: 1, tartes: 1 }, gain: 20 }),
    elimine: fin({ elimine: true, degats: 2 }, { moi: { vies: 0, tartes: 2, serie: 0, gadgets: [] } }),
    ouf: fin({ projectile: "confettis", paris: [{ joueurId: "j1", juste: false }] }, { coup: 13 }),
    culot: fin({ projectile: "confettis", tireurId: "j1", cibleId: "j1", rejoue: true }, { gain: 50 }),
    mouche: fin({ tireurId: "j1", cibleId: "j6" }, { coup: 14, gain: 40 }),
    juste: fin({ tireurId: "j2", cibleId: "j6", paris: [{ joueurId: "j1", juste: true }] }, { gain: 20 }),
    rate: fin({ projectile: "confettis", tireurId: "j2", cibleId: "j6", paris: [{ joueurId: "j1", juste: false }] }),
    retour: fin({ tireurId: "j2", cibleId: "j6", revenantId: "j1", paris: [{ joueurId: "j1", juste: true }] }, { moi: { vies: 1, tartes: 0, gadgets: [] }, gain: 20 }),
    manche: { etape: "manche", manche: MANCHE, place: 2, gain: 120, points: 340, derniere: false },
    resultats: { etape: "resultats", rang: 2, points: 640, tartesRecues: 3, tartesDonnees: 5, parisJustes: 7, issue },
  } satisfies Record<string, VueTelephoneRoulette>;

  const scene = (n: number, s: Partial<JeuTele> = {}): JeuTele => ({
    etape: "jeu", mode: "choix", manche: MANCHE, coup: 12, joueurs: table(n), actifId: "j2", charge: null, restants: 5, cibleId: null, gadget: null, doubleCreme: false, verdict: null, parieurs: ["j1", "j4"],
    phrase: "Le canon est chaud, les serviettes sont prêtes.", finA: Date.now() + 42_000, dureeMs: 60_000, cibleChoisie: false, attendus: n - 1, ...s,
  });
  const tele = {
    intro: { etape: "intro", regle: REGLE },
    charge: scene(8, { mode: "charge", charge: { tartes: 3, confettis: 5 }, restants: 8, phrase: "Regardez bien, on ne le montrera pas deux fois." }),
    choix: scene(8),
    "choix-derniers": scene(8, { cibleChoisie: true, ...FIN() }),
    "choix-trois": scene(3, { parieurs: ["j3"] }),
    gadget: scene(8, { mode: "gadget", gadget: { type: "ficelle", victimeId: "j4", montre: null }, phrase: "Wilhelmina M passera son prochain tour." }),
    tir: scene(8, { mode: "tir", cibleId: "j6", doubleCreme: true, phrase: "Konstantinos regrette d’être venu." }),
    verdict: scene(8, { mode: "verdict", cibleId: "j6", verdict: verdict({ cibleId: "j6" }), phrase: "En plein nez, avec la cerise." }),
    manche: { etape: "manche", manche: MANCHE, gagnantId: "j6", joueurs: table(8), gains: table(8).map((j, i) => ({ joueurId: j.joueurId, gain: 200 - i * 25 })), derniere: false, finA: Date.now() + 6_000, dureeMs: 6_000 },
    resultats: { etape: "resultats", classement: table(8).map((j, i) => ({ joueurId: j.joueurId, points: 1240 - i * 130, tartesRecues: i, tartesDonnees: 8 - i, parisJustes: 3 })), issue },
  } satisfies Record<string, VueTeleRoulette>;
  return { tele, telephone };
}
