"use client";

import type { EtatPrive, EtatPublic, JoueurPublic } from "@blink/shared";
import { Bouton, Ligne } from "../composants";
import { Blink, Pion } from "../da";
import { rangOrdinal } from "../lib/format";
import { OBJET, REGLE_FILANTS } from "../lib/libelles";
import { lieuDe } from "./calculs-attraction";
import { CartePartie } from "./CartePartie";
import type { Cliche } from "./carte";
import { ImageObjet, JaugeBlink, rappelEvenement } from "./commun";
import { phrasePassage, rangDePassage } from "./tour";

export type Vue = "jeu" | "carte" | "objets" | "filants";

/** Ce qui se passe hors du tour d’un joueur, en une phrase courte. */
const PHASE: Partial<Record<EtatPublic["phase"], string>> = {
  ordre_passage: "Les dés d’ordre roulent",
  annonce_tour: "Un nouveau tour commence",
  transition_mini_jeu: "Un mini-jeu arrive",
  mini_jeu: "Le mini-jeu est en cours",
  recompenses: "Les gains arrivent",
  bonus_fin: "Les Blinks filants tombent",
};

/** Les deux vues à part, au même endroit sur tous les écrans d’attente. */
export function BoutonsVues({ prive, ouvrir }: { prive: EtatPrive; ouvrir: (vue: Vue) => void }) {
  const n = prive.inventaire.length;
  return (
    <div className="duo duo--vues">
      <Bouton variante="secondaire" taille="moyen" onClick={() => ouvrir("objets")}>Mes objets{n > 0 && <span className="compte">{n}</span>}</Bouton>
      <Bouton variante="secondaire" taille="moyen" onClick={() => ouvrir("filants")}>Blinks filants</Bouton>
    </div>
  );
}

/** « Léa est à la Pie », « Duel : Léa contre Tom », ou null quand rien de particulier ne se joue. À moi, on dit « tu » : la
 * télé annonce la scène un instant avant que mon téléphone ne demande quelque chose. */
function titreScene(etat: EtatPublic, actif: JoueurPublic, moiId: string): string | null {
  if (etat.etape === "attraction" && etat.attraction) return `${actif.id === moiId ? "Tu es" : `${actif.pseudo} est`} ${lieuDe(etat.attraction)}`;
  if (etat.etape !== "duel" || !etat.duel) return null;
  const nom = (id: string) => etat.joueurs.find((j) => j.id === id)?.pseudo ?? "un joueur";
  const { attaquantId, defenseurId } = etat.duel;
  if (moiId === attaquantId || moiId === defenseurId) return `Duel contre ${nom(moiId === attaquantId ? defenseurId : attaquantId)}`;
  return `Duel\u00A0: ${nom(attaquantId)} contre ${nom(defenseurId)}`;
}

/**
 * Personne ne m’attend : qui joue, où en est le plateau, quand je joue, où j’en suis du prochain Blink. `parier` : j’ai passé,
 * mais le dé n’est pas encore parti.
 */
export function AttenteTour({ etat, prive, moi, montre, ouvrir, parier }: { etat: EtatPublic; prive: EtatPrive; moi: JoueurPublic; montre: Cliche; ouvrir: (vue: Vue) => void; parier?: () => void }) {
  const actif = etat.phase === "tour_joueur" ? (etat.joueurs.find((j) => j.id === etat.joueurActifId) ?? null) : null;
  const autre = actif !== null && actif.id !== moi.id;
  const rang = etat.phase === "ordre_passage" ? rangDePassage(etat, moi.id) : null;
  // Une scène se joue sur la télé : c’est là qu’il faut regarder, la place dans l’ordre attendra.
  const scene = actif && titreScene(etat, actif, moi.id);
  const phrase = scene ? "Regarde la télé" : autre ? phrasePassage(etat, moi.id) : rang !== null ? rang === 1 ? "Tu joues en premier" : `Tu joues en ${rang}e position` : actif ? null : (PHASE[etat.phase] ?? null);
  const rappel = rappelEvenement(etat);
  // Passer sur le Blink avec assez de pièces suffit : personne ne choisit, la télé joue la scène.
  if (actif && etat.etape === "blink") {
    return (
      <div className="tel__corps attente">
        <div className="attente__centre">
          <span className="attente__blink"><Blink largeur={200} demo /></span>
          <h1>{autre ? `${actif.pseudo} prend un Blink` : "Tu prends un Blink"}</h1>
          {!autre && <p className="attente__phrase">{moi.blinks > 1 ? `Tu en as ${moi.blinks}` : "C’est ton premier"}</p>}
        </div>
      </div>
    );
  }
  return (
    <div className="tel__corps attente">
      <div className="attente__tete">
        {autre && <Pion astre={actif.astre} couleur={actif.couleur} taille={44} estompe={!actif.estBot && !actif.connecte} />}
        <div>
          <h1>{scene || autre ? scene || `Au tour de ${actif.pseudo}` : "Regarde la télé"}</h1>
          {phrase && <p className="attente__phrase">{phrase}</p>}
        </div>
      </div>
      <div className={`attente__carte ${parier ? "attente__carte--serree" : ""}`}><CartePartie etat={etat} montre={montre} moiId={moi.id} surAppui={() => ouvrir("carte")} /></div>
      <div className="attente__bas">
        {rappel && <p className="attente__rappel">{rappel}</p>}
        {parier && <Bouton variante="secondaire" taille="moyen" large onClick={parier}>Parier sur ce dé</Bouton>}
        <JaugeBlink joueur={moi} />
        <BoutonsVues prive={prive} ouvrir={ouvrir} />
      </div>
    </div>
  );
}

/** Mes objets, ou ma place dans les Blinks filants : à part, et refermé tout seul quand on attend quelque chose de moi. */
export function VueSecondaire({ vue, prive, fermer }: { vue: Exclude<Vue, "jeu" | "carte">; prive: EtatPrive; fermer: () => void }) {
  // Mes meilleures places d’abord, puis les titres où je ne suis pas encore classé.
  const filants = [...(prive.blinksFilants ?? [])].sort((a, b) => (a.rang || 99) - (b.rang || 99));
  const n = prive.inventaire.length;
  return (
    <div className="tel__corps attente">
      <div className="vue">
        <h1>{vue === "objets" ? "Mes objets" : "Blinks filants"}</h1>
        {vue === "objets" ? (
          n === 0 ? (
            <p className="doux">Aucun objet. La Station en vend.</p>
          ) : (
            <div className="offres">
              {prive.inventaire.map((id, i) => (
                <Ligne key={`${id}-${i}`} debut={<ImageObjet id={id} />} titre={OBJET[id].nom} detail={OBJET[id].effet} />
              ))}
            </div>
          )
        ) : (
          <>
            <p className="doux">{REGLE_FILANTS}</p>
            <ul className={`filants ${filants.length > 5 ? "filants--deux" : ""}`} aria-label="Ta place dans chaque catégorie">
              {filants.map((c) => (
                <li key={c.id} className={c.rang === 1 ? "filants__tete" : c.rang === 0 ? "filants__hors" : undefined}>
                  <span>{c.libelle}</span>
                  <b>{c.rang === 0 ? "Pas classé" : c.rang === 1 ? "En tête" : `${rangOrdinal(c.rang)} sur\u00A0${c.sur}`}</b>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="attente__bas">
        <Bouton variante="secondaire" taille="moyen" large onClick={fermer}>Retour au jeu</Bouton>
      </div>
    </div>
  );
}
