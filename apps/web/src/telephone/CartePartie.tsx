"use client";

// La carte du plateau pendant la partie : petite sur l’écran d’attente, grande quand on la touche, cadrée sur les
// trajets à une bifurcation. Les positions passent par `carte.ts`, qui ne devance jamais la télé.

import { useState } from "react";
import { dureeMs, PLATEAU_ANNEAU_NAVETTES, PLATEAU_POTAGER_SATURNE, type ActionAttendue, type EtatPublic, type JoueurPublic, type Plateau } from "@blink/shared";
import { Bouton, MiniCarte } from "../composants";
import { pluriel, sansArticle } from "../lib/format";
import { debuterSuivi, distance, suivre, type Cliche, type Suivi } from "./carte";
import { EcranAction } from "./commun";
import { IconeCase } from "./IconeCase";
import { NOM_LIEU } from "./tour";

const PLATEAUX = [PLATEAU_POTAGER_SATURNE, PLATEAU_ANNEAU_NAVETTES];

export const plateauDe = (etat: EtatPublic): Plateau | null => PLATEAUX.find((p) => p.id === etat.plateau.id) ?? null;
export const navettesAQuai = (etat: EtatPublic): number[] => etat.plateau.navettesOuvertes ?? [etat.plateau.navetteOuverte];

/** Positions et Blink à montrer. À garder au sommet du téléphone : le suivi a besoin de tous les états, dans l’ordre. */
export function useCarteSuivie(etat: EtatPublic | null): Cliche | null {
  const [garde, setGarde] = useState<Suivi | null>(null);
  let suivi = garde;
  if (etat && garde?.etat !== etat) {
    suivi = garde ? suivre(garde, etat) : debuterSuivi(etat);
    setGarde(suivi);
  }
  return suivi?.montre ?? null;
}

/** « Le Blink est 7 cases devant toi », ou null si on ne sait pas y aller. */
function phraseBlink(etat: EtatPublic, montre: Cliche, moiId: string): string | null {
  const plateau = plateauDe(etat);
  const n = plateau && distance(plateau, montre.positions[moiId] ?? null, montre.caseBlink, navettesAQuai(etat), montre.decor.tournesol);
  return n ? `Le Blink est ${n}\u00A0case${n > 1 ? "s" : ""} devant toi` : null;
}

type PropsCartePartie = Pick<React.ComponentProps<typeof MiniCarte>, "variante" | "trajets" | "trajetChoisi" | "surTrajet" | "quartiers" | "quartierChoisi" | "surQuartier" | "surAppui"> & { etat: EtatPublic; montre: Cliche; moiId: string };

export function CartePartie({ etat, montre, moiId, surAppui, ...reste }: PropsCartePartie) {
  const plateau = plateauDe(etat);
  if (!plateau) return null;
  const { tournesol, citerne, pousses } = montre.decor;
  const couleur = (id: string) => etat.joueurs.find((j) => j.id === id)?.couleur;
  const dit = [
    surAppui ? "Agrandir la carte" : "Carte du plateau",
    phraseBlink(etat, montre, moiId),
    tournesol && `Le Tournesol ouvre la route vers ${tournesol === "est" ? "l’Observatoire" : "le Verger"}`,
    citerne > 0 && `${pluriel(citerne, "pièce", "pièces")} dans la Citerne`,
  ];
  return (
    <MiniCarte
      plateau={plateau}
      joueurs={etat.joueurs.map((j) => ({ ...j, connecte: j.estBot || j.connecte, position: montre.positions[j.id] ?? null }))}
      moiId={moiId}
      actifId={etat.phase === "tour_joueur" ? etat.joueurActifId : null}
      caseBlink={montre.caseBlink}
      navettes={navettesAQuai(etat)}
      tournesol={tournesol}
      citerne={citerne}
      pousses={pousses.flatMap((p) => couleur(p.joueurId) ? [{ caseId: p.caseId, couleur: couleur(p.joueurId)! }] : [])}
      surAppui={surAppui}
      etiquette={dit.filter(Boolean).join(". ")}
      {...reste}
    />
  );
}

const DUREE: Partial<Record<ActionAttendue["type"], "choix_max" | "achat_max" | "attraction_max">> = { mon_tour: "choix_max", cible: "choix_max", station: "achat_max", attraction: "attraction_max" };

/** La grande carte, et le nom de chaque lieu. Le temps de l’action en cours y reste visible : consulter le plateau n’arrête pas le minuteur. */
export function VueCarte({ etat, montre, moi, action, fermer }: { etat: EtatPublic; montre: Cliche; moi: JoueurPublic; action: ActionAttendue | null; fermer: () => void }) {
  const duree = action ? DUREE[action.type] : undefined;
  const lieux = (Object.keys(NOM_LIEU) as (keyof typeof NOM_LIEU)[]).filter((type) => plateauDe(etat)?.cases.some((c) => c.type === type));
  return (
    <EcranAction titre="La carte" sousTitre={phraseBlink(etat, montre, moi.id)} finA={duree ? etat.phaseFinA : null} dureeMs={duree && dureeMs(duree)}>
      <div className="carte-grande"><CartePartie etat={etat} montre={montre} moiId={moi.id} variante="grande" /></div>
      {lieux.length > 0 && (
        <ul className="legende" aria-label="Les lieux du plateau">
          {lieux.map((type) => (
            <li key={type}><IconeCase type={type} taille={30} />{sansArticle(NOM_LIEU[type])}</li>
          ))}
        </ul>
      )}
      <Bouton variante="secondaire" taille="moyen" large onClick={fermer}>Retour au jeu</Bouton>
    </EcranAction>
  );
}
