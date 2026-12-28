// État public d’une partie d’essai (`HoteLocal`), tel que le reçoivent les écrans : de quoi rendre un mini-jeu hors du
// serveur. Sert à « jouer seul », au banc d’écrans et aux essais du serveur (apps/server/tests/conformite/ecrans.ts).
import type { EtatPublic, JoueurPublic } from "@blink/shared";
import type { EtatHoteLocal, ModuleMiniJeu } from "@serveur/mini-jeux/index.js";
import { etatBase } from "../apercu/fixtures";

export function joueursPublics(e: EtatHoteLocal): JoueurPublic[] {
  return e.joueurs.map((j, i) => ({
    id: j.id,
    pseudo: j.pseudo,
    astre: j.astre as JoueurPublic["astre"],
    couleur: j.couleur as JoueurPublic["couleur"],
    estBot: !j.humain,
    connecte: j.connecte,
    position: null,
    pieces: 0,
    blinks: 0,
    nbObjets: 0,
    rang: i + 1,
    effets: [],
    aAgi: false,
    tourArrivee: 1,
  }));
}

export function etatPublic(module: ModuleMiniJeu, e: EtatHoteLocal, maintenant: number): EtatPublic {
  const d = module.declaration;
  const sous = e.sousPhase === "jeu" || e.sousPhase === "resultats" ? e.sousPhase : "intro";
  const js = joueursPublics(e);
  return etatBase("mini_jeu", {
    sousPhase: sous,
    miniJeu: { id: d.id, nom: d.nom.fr, regle: d.regleEnUnePhrase.fr, numero: 1, sousPhase: sous },
    joueurs: js,
    classement: js.map((j) => j.id),
    phaseFinA: e.finA,
    maintenantServeur: maintenant,
  });
}
