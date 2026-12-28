// Fin de partie : Blinks filants (bonus), classement final, égalités, podium.
import type { IdJoueur, ResultatFinal } from "@blink/shared";
import { REGISTRE_BONUS } from "../bonus/index.js";
import { typo } from "./notions.js";
import type { Partie } from "./partie.js";
import type { JoueurEtat } from "./types.js";

/** Instant de la révélation du gagnant dans la scène d’une catégorie (ms depuis son début) : la catégorie et sa
 * phrase de règle, puis le podium des trois premiers, puis le gagnant et son +1 Blink (télé : `tele/Fin.tsx`). */
export const REVELATION_GAGNANT_MS = 11_000;

/** Pourquoi ce joueur gagne : la table doit comprendre quand ce n’est pas le premier de la catégorie. */
function phraseGain(gagnant: JoueurEtat, libelle: string, devant: JoueurEtat[]): string {
  if (devant.length === 0) return `${gagnant.pseudo} gagne un Blink filant : ${libelle}.`;
  const place = devant.length === 1 ? "deuxième" : devant.length === 2 ? "troisième" : `${devant.length + 1}e`;
  const noms = devant.map((j) => j.pseudo).join(" et ");
  return `${gagnant.pseudo}, ${place}, gagne le Blink filant «\u00a0${libelle}\u00a0» : ${noms} en ${devant.length > 1 ? "ont" : "a"} déjà un.`;
}

export function entrerBonusFin(p: Partie): void {
  const s = p.s;
  // Un humain qui n’a jamais embarqué (profil jamais validé) ne concourt pas.
  const joueurs = p.s.joueurs.filter((j) => !j.retire && (j.estBot || j.profilValide));
  // Classement d’avant bonus : sert à départager les égalités de catégorie (le moins bien classé l’emporte).
  const avant = p.classement().filter((j) => !j.retire);
  const rangAvant = new Map(avant.map((j, i) => [j.id, i]));

  const tirables = s.categoriesBlinksFilants.filter((id) => {
    const m = REGISTRE_BONUS.get(id);
    return m && joueurs.some((j) => m.eligible(j));
  });
  const nombre = p.reglages.bonus_fin.categories_tirees[String(Math.min(8, Math.max(3, joueurs.length)))] ?? 0;

  const blinksFilants: ResultatFinal["blinksFilants"] = [];
  // Gains de chaque catégorie, dans l’ordre de la séquence : comptés dans le classement final dès maintenant, mais
  // ajoutés aux compteurs des joueurs seulement quand la télé révèle le gagnant (sinon les cartes affichaient le
  // Blink avant la scène).
  const gains: { joueur: JoueurEtat; blinks: number }[] = [];
  for (const id of p.rng.melanger(tirables).slice(0, nombre)) {
    const m = REGISTRE_BONUS.get(id);
    if (!m) continue;
    const servi = (j: JoueurEtat): boolean => gains.some((g) => g.joueur.id === j.id);
    // À égalité, celui qui n’a pas encore de Blink filant, puis le moins bien classé.
    const ordre = joueurs
      .filter((j) => m.eligible(j))
      .sort(
        (a, b) =>
          m.valeur(b) - m.valeur(a) || Number(servi(a)) - Number(servi(b)) || (rangAvant.get(b.id) ?? 0) - (rangAvant.get(a.id) ?? 0) || p.rng.suivant() - 0.5,
      );
    // Un joueur différent à chaque fois, si possible : le premier de la catégorie, ou le suivant quand ceux d’avant ont déjà le
    // leur. Tous ceux qui ont marqué l’ont déjà : le premier en reçoit un de plus. Le plafond de la partie ne compte plus ici.
    const gagnant = ordre.find((j) => !servi(j)) ?? ordre[0];
    if (!gagnant) continue;
    const devant = ordre.slice(0, ordre.indexOf(gagnant));
    const phrase = typo(phraseGain(gagnant, m.libelle, devant));
    gains.push({ joueur: gagnant, blinks: p.reglages.bonus_fin.blinks_par_categorie });
    blinksFilants.push({
      categorie: m.id,
      libelle: m.libelle,
      statistique: m.statistique,
      gagnants: [gagnant.id],
      top: ordre.slice(0, 3).map((j) => ({ joueurId: j.id, valeur: Math.round(Math.abs(m.valeur(j)) * 100) / 100 })),
    });
    p.evenement({ type: "scene", nom: "blink_filant", dureeMs: p.durees.bonusParCategorieMs, donnees: { categorie: m.id, libelle: m.libelle, gagnantId: gagnant.id, rang: devant.length + 1, phrase } });
    p.evenement({ type: "message", texte: phrase });
  }

  for (const g of gains) g.joueur.blinks += g.blinks;
  const { classement, tirage } = classerFinal(p);
  s.fin = {
    classement: classement.map((j, i) => ({ joueurId: j.id, rang: i + 1, blinks: j.blinks, pieces: j.pieces })),
    blinksFilants,
    tirage,
  };
  for (const g of gains) g.joueur.blinks -= g.blinks;
  if (tirage) p.evenement({ type: "scene", nom: "tirage", dureeMs: p.durees.tirageMs, donnees: { joueurId: classement[0]?.id } });
  const duree = p.durees.bonusIntroMs + blinksFilants.length * p.durees.bonusParCategorieMs + (tirage ? p.durees.tirageMs : 0);
  const appliques = new Set<number>();
  const appliquer = (k: number) => {
    const g = gains[k];
    if (!g || appliques.has(k)) return;
    appliques.add(k);
    g.joueur.blinks += g.blinks;
  };
  gains.forEach((_, k) => {
    const instant = Math.min(p.durees.bonusIntroMs + k * p.durees.bonusParCategorieMs + REVELATION_GAGNANT_MS, duree);
    p.planifier(instant, () => {
      appliquer(k);
      p.signaler();
    });
  });
  p.minuterPhase(duree, () => {
    gains.forEach((_, k) => appliquer(k)); // filet : tout est appliqué avant le podium
    p.aller("podium");
  });
}

/**
 * Blinks, puis pièces, puis tirage. Les joueurs retirés ferment la marche (le premier retiré finit dernier). Un humain
 * qui n’a jamais embarqué (profil jamais validé) n’est pas classé.
 */
function classerFinal(p: Partie): { classement: JoueurEtat[]; tirage: boolean } {
  const actifs = p.s.joueurs.filter((j) => !j.retire && (j.estBot || j.profilValide));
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
