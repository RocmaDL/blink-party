// Fin de partie : Blinks filants (bonus), classement final, égalités, podium.
import type { IdJoueur, ResultatFinal } from "@blink/shared";
import { REGISTRE_BONUS } from "../bonus/index.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat } from "./types.js";

export function entrerBonusFin(p: Partie): void {
  const s = p.s;
  const joueurs = p.s.joueurs.filter((j) => !j.retire);
  // Classement d’avant bonus : sert à départager les égalités de catégorie (le moins bien classé l’emporte).
  const avant = p.classement().filter((j) => !j.retire);
  const rangAvant = new Map(avant.map((j, i) => [j.id, i]));

  const tirables = s.categoriesBlinksFilants.filter((id) => {
    const m = REGISTRE_BONUS.get(id);
    return m && joueurs.some((j) => m.eligible(j));
  });
  const tirees = p.rng.melanger(tirables).slice(0, p.reglages.bonus_fin.categories_tirees);

  const blinksFilants: ResultatFinal["blinksFilants"] = [];
  for (const id of tirees) {
    const m = REGISTRE_BONUS.get(id);
    if (!m) continue;
    const eligibles = joueurs.filter((j) => m.eligible(j));
    const ordre = [...eligibles].sort(
      (a, b) => m.valeur(b) - m.valeur(a) || (rangAvant.get(b.id) ?? 0) - (rangAvant.get(a.id) ?? 0) || p.rng.suivant() - 0.5,
    );
    const gagnant = ordre[0];
    if (!gagnant) continue;
    gagnant.blinks += p.reglages.bonus_fin.blinks_par_categorie;
    blinksFilants.push({
      categorie: m.id,
      libelle: m.libelle,
      gagnants: [gagnant.id],
      top: ordre.slice(0, 3).map((j) => ({ joueurId: j.id, valeur: Math.round(Math.abs(m.valeur(j)) * 100) / 100 })),
    });
    p.evenement({ type: "scene", nom: "blink_filant", dureeMs: p.durees.bonusParCategorieMs, donnees: { categorie: m.id, libelle: m.libelle, gagnantId: gagnant.id } });
    p.evenement({ type: "message", texte: `${gagnant.pseudo} gagne un Blink filant : ${m.libelle}.` });
  }

  const { classement, tirage } = classerFinal(p);
  s.fin = {
    classement: classement.map((j, i) => ({ joueurId: j.id, rang: i + 1, blinks: j.blinks, pieces: j.pieces })),
    blinksFilants,
    tirage,
  };
  if (tirage) p.evenement({ type: "scene", nom: "tirage", dureeMs: p.durees.tirageMs, donnees: { joueurId: classement[0]?.id } });
  const duree = p.durees.bonusIntroMs + blinksFilants.length * p.durees.bonusParCategorieMs + (tirage ? p.durees.tirageMs : 0);
  p.minuterPhase(duree, () => p.aller("podium"));
}

/** Blinks, puis pièces, puis tirage. Les joueurs retirés ferment la marche (le premier retiré finit dernier). */
function classerFinal(p: Partie): { classement: JoueurEtat[]; tirage: boolean } {
  const actifs = p.s.joueurs.filter((j) => !j.retire);
  const retires = p.s.joueurs.filter((j) => j.retire).sort((a, b) => (b.ordreRetrait ?? 0) - (a.ordreRetrait ?? 0));
  const cle = new Map<IdJoueur, number>(actifs.map((j) => [j.id, p.rng.suivant()]));
  const tries = [...actifs].sort((a, b) => b.blinks - a.blinks || b.pieces - a.pieces || (cle.get(a.id) ?? 0) - (cle.get(b.id) ?? 0));
  const [premier, deuxieme] = tries;
  const tirage = !!premier && !!deuxieme && premier.blinks === deuxieme.blinks && premier.pieces === deuxieme.pieces;
  return { classement: [...tries, ...retires], tirage };
}

export function entrerPodium(p: Partie): void {
  p.s.termineLe = p.horloge.maintenant();
  p.s.phaseFinA = null;
  // Les bots attendent que le Capitaine relance : rien à planifier.
}
