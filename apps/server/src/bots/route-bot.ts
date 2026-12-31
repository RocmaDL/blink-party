// Route d’un bot à un embranchement : ce que rapporte et coûte la suite de cases annoncée, avec un peu d’envie du moment.
// Sans attractions, le bot suit la route par défaut du moteur (au plus près du Blink).
import type { IdCase, TypeCase } from "@blink/shared";
import { attractionAVisiter } from "../moteur/attraction-moteur.js";
import { BLINKS_MAX, peutAcheterBlink } from "../moteur/blink-moteur.js";
import { typeCase } from "../moteur/evolution-moteur.js";
import type { Partie } from "../moteur/partie.js";
import { montantPeage, pousseSur } from "../moteur/pousses-moteur.js";
import { routeParDefaut } from "../moteur/route-moteur.js";
import type { JoueurEtat, RouteCandidate } from "../moteur/types.js";

/** Ce que vaut l’arrêt sur une case, en pièces, à peu près. */
const VALEUR_ARRET: Partial<Record<TypeCase, number>> = { cadeau: 6, chaos: 1 };

/** Pièces qui manquent encore à un bot pour qu’il s’approche déjà du Blink : à peu près ce que rapporte un mini-jeu ou deux. */
const PRESQUE = 15;

export function routeBot(p: Partie, bot: JoueurEtat): IdCase {
  if (!p.reglages.attractions.actif) return routeParDefaut(p, bot);
  const notes = bot.tour.routes.map((r) => ({ r, note: noter(p, bot, r) + p.botRng.suivant() * 6 }));
  notes.sort((a, b) => b.note - a.note);
  return notes[0]?.r.suivante ?? routeParDefaut(p, bot);
}

function noter(p: Partie, bot: JoueurEtat, r: RouteCandidate): number {
  const { cases } = p.reglages;
  const soir = p.api.facteurDuSoir;
  const arrivee = r.chemin[r.chemin.length - 1] as IdCase;
  const type = typeCase(p, arrivee);
  const reste = bot.pieces - (r.prix ?? 0);
  const manque = p.api.prixBlink(bot.id) - reste;
  const peutPayer = manque <= 0;
  let note = -(r.prix ?? 0);
  if (r.chemin.includes(p.s.caseBlink) && peutAcheterBlink(p, bot) && peutPayer) note += 60;
  // Se rapprocher du Blink compte pour qui a de quoi le payer, ou l’aura après un ou deux mini-jeux.
  const envie = bot.blinks >= BLINKS_MAX ? 0 : peutPayer ? 3 : manque <= PRESQUE ? 1.5 : 0.3;
  note -= Math.min(30, p.graphe.distance(arrivee, p.s.caseBlink)) * envie;
  for (const c of r.chemin) {
    const attraction = attractionAVisiter(p, bot, c)?.id;
    if (attraction === "pie" || attraction === "cueillette") note += 4;
    if (attraction === "serre" && reste >= (p.reglages.objets["graine"]?.prix ?? 0) && bot.inventaire.length < p.reglages.inventaire_max) note += 3;
    const pousse = pousseSur(p, c);
    if (pousse && pousse.joueurId !== bot.id) note -= Math.min(reste, montantPeage(p, pousse));
  }
  if (type === "bleue") note += cases.bleue * soir;
  else if (type === "petite") note += cases.petite;
  else if (type === "rouge") note -= cases.rouge * soir;
  else if (type === "citerne") note += p.s.citerne;
  else note += VALEUR_ARRET[type] ?? 0;
  return note;
}
