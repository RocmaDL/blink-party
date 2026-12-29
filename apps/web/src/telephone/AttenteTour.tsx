"use client";

// Personne ne m’attend : qui joue et ce qu’il fait, quand vient mon tour, et trois onglets toujours là : la carte, les paris,
// mes objets. L’onglet ouvert ne bouge pas quand l’état change ; seule une demande passe par-dessus.

import { useContext, useEffect, useState } from "react";
import { delaiPourPasser, type EtatPrive, type EtatPublic, type JoueurPublic } from "@blink/shared";
import { Bouton, Icone, Onglets } from "../composants";
import { Pion } from "../da";
import { rangOrdinal } from "../lib/format";
import { REGLE_FILANTS } from "../lib/libelles";
import { lieuDe } from "./calculs-attraction";
import { CarteParcours, plateauDe, type MemoireCarte } from "./CartePartie";
import type { Cliche } from "./carte";
import { JaugeBlink, LienContexte, rappelEvenement, useEnvoi } from "./commun";
import { FicheObjet, PLACES, Sac } from "./FicheObjet";
import { Dialogue } from "./Lobby";
import { cleEnvoiParis, Paris, ResultatPari, type SuiviParis } from "./Paris";
import { estArrivee } from "./parcours";
import { aPasser, phraseActivite, phrasePassage, rangDePassage } from "./tour";

export type NomOnglet = "carte" | "paris" | "objets";

/** Ce qui se passe hors du tour d’un joueur, en une phrase courte. */
const PHASE: Partial<Record<EtatPublic["phase"], string>> = {
  ordre_passage: "Les dés d’ordre roulent",
  annonce_tour: "Un nouveau tour commence",
  transition_mini_jeu: "Un mini-jeu arrive",
  mini_jeu: "Le mini-jeu est en cours",
  recompenses: "Les gains arrivent",
  bonus_fin: "Les Blinks filants tombent",
};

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

export function AttenteTour({ etat, prive, moi, montre, memoire, onglet, surOnglet, paris }: { etat: EtatPublic; prive: EtatPrive; moi: JoueurPublic; montre: Cliche; memoire: MemoireCarte; onglet: NomOnglet; surOnglet: (o: NomOnglet) => void; paris: SuiviParis | null }) {
  const envoi = useEnvoi(cleEnvoiParis(paris));
  const actif = etat.phase === "tour_joueur" ? (etat.joueurs.find((j) => j.id === etat.joueurActifId) ?? null) : null;
  const autre = actif !== null && actif.id !== moi.id;
  const rang = etat.phase === "ordre_passage" ? rangDePassage(etat, moi.id) : null;
  const scene = actif && titreScene(etat, actif, moi.id);
  const titre = scene ?? (autre ? phraseActivite(etat, actif.pseudo) : "Regarde la télé");
  const phrase = scene ? "Regarde la télé" : autre ? phrasePassage(etat, moi.id) : rang !== null ? rang === 1 ? "Tu joues en premier" : `Tu joues en ${rang}e position` : actif ? null : (PHASE[etat.phase] ?? null);
  const rappel = rappelEvenement(etat);

  // Pas de fonction fermée visible : les paris et la carte n’ont leur onglet que s’ils existent.
  const parisLa = estArrivee(etat, "paris") && (etat.plateau.nouveautes !== undefined || !!prive.pari || !!prive.parisAvance);
  const carteLa = plateauDe(etat) !== null;
  const ouvert: NomOnglet = (onglet === "paris" && !parisLa) || (onglet === "carte" && !carteLa) ? (carteLa ? "carte" : "objets") : onglet;
  const tickets = prive.parisAvance?.tickets.length ?? 0;
  const surLeDe = paris?.attendu ? etat.joueurs.find((j) => j.id === paris.pari?.surJoueurId) : undefined;

  return (
    <div className="tel__corps attente-tour">
      <div className="attente-tour__tete">
        {autre && <Pion astre={actif.astre} couleur={actif.couleur} taille={44} estompe={!actif.estBot && !actif.connecte} />}
        <div className="attente-tour__mots">
          <h1>{titre}</h1>
          {(phrase || rappel) && <p>{[phrase, rappel].filter(Boolean).join(". ")}</p>}
        </div>
      </div>
      <div className="attente-tour__panneau" id="onglet-parcours" role="tabpanel" aria-label={NOMS[ouvert]}>
        {ouvert === "carte" && <CarteParcours etat={etat} montre={montre} moi={moi} memoire={memoire} />}
        {ouvert === "paris" && paris && <Paris suivi={paris} envoi={envoi} etat={etat} moi={moi} />}
        {ouvert === "objets" && <MesObjets prive={prive} moi={moi} etat={etat} />}
        {paris?.resultat && <ResultatPari key={paris.resultat.cle} resultat={paris.resultat} enPause={!!etat.pause} fini={paris.resultatVu} />}
      </div>
      {surLeDe && ouvert !== "paris" && (
        <div className="appel-pari">
          <p>Un pari sur le dé de <b>{surLeDe.pseudo}</b>{"\u00A0"}?</p>
          <Bouton taille="moyen" onClick={() => surOnglet("paris")}>Parier</Bouton>
          <Bouton variante="secondaire" taille="moyen" disabled={envoi.enCours !== null} onClick={() => envoi.envoyer("passer", { type: "passer_pari" })}>Je passe</Bouton>
        </div>
      )}
      <Onglets
        etiquette="En attendant ton tour"
        panneau="onglet-parcours"
        valeur={ouvert}
        surChoix={(v) => surOnglet(v as NomOnglet)}
        onglets={[
          ...(carteLa ? [{ valeur: "carte", libelle: NOMS.carte, icone: <Icone nom="carte" /> }] : []),
          ...(parisLa ? [{ valeur: "paris", libelle: NOMS.paris, icone: <Icone nom="ticket" />, compte: tickets, signal: paris?.attendu ? "un dé à parier" : undefined }] : []),
          { valeur: "objets", libelle: NOMS.objets, icone: <Icone nom="sac" />, compte: prive.inventaire.length },
        ]}
      />
    </div>
  );
}

const NOMS: Record<NomOnglet, string> = { carte: "Carte", paris: "Paris", objets: "Mes objets" };

// ---------- Mes objets ----------

/** Mon sac, expliqué, et ma place dans les Blinks filants. */
export function MesObjets({ prive, moi, etat }: { prive: EtatPrive; moi: JoueurPublic; etat: EtatPublic }) {
  const [ouvert, setOuvert] = useState<number | null>(null);
  // Mes meilleures places d’abord, puis les titres où je ne suis pas encore classé.
  const filants = [...(prive.blinksFilants ?? [])].sort((a, b) => (a.rang || 99) - (b.rang || 99));
  const n = prive.inventaire.length;
  return (
    <div className="mes-objets">
      <div className="etal__sac"><span>{n} sur {PLACES}</span><Sac objets={prive.inventaire} /></div>
      {n === 0 ? (
        <p className="doux">{estArrivee(etat, "boutique") ? "Ton sac est vide. La boutique vend des objets, les mini-jeux en font gagner." : "Ton sac est vide. Les mini-jeux font gagner des objets."}</p>
      ) : (
        <div className="objets">
          {prive.inventaire.map((id, i) => <FicheObjet key={`${id}-${i}`} id={id} ouverte={ouvert === i} surAppui={() => setOuvert(ouvert === i ? null : i)} />)}
        </div>
      )}
      <JaugeBlink joueur={moi} />
      {filants.length > 0 && (
        <details className="mes-filants">
          <summary>Blinks filants<Icone nom="bas" taille={22} /></summary>
          <p className="doux">{REGLE_FILANTS}</p>
          <ul className="filants" aria-label="Ta place dans chaque catégorie">
            {filants.map((c) => (
              <li key={c.id} className={c.rang === 1 ? "filants__tete" : c.rang === 0 ? "filants__hors" : undefined}>
                <span>{c.libelle}</span>
                <b>{c.rang === 0 ? "Pas classé" : c.rang === 1 ? "En tête" : `${rangOrdinal(c.rang)} sur\u00A0${c.sur}`}</b>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

// ---------- Le Capitaine passe pour un endormi ----------

/**
 * Après 30 s d’attente, un bouton discret chez le Capitaine, sous le bandeau, quel que soit l’écran. Si c’est le Capitaine
 * qu’on attend, il vient chez les autres, après 90 s (`delaiPourPasser`, la même règle au serveur). Il demande confirmation :
 * le jeu répond alors à la place de tous ceux qu’on attend.
 */
export function PasserAttente({ etat, prive }: { etat: EtatPublic; prive: EtatPrive }) {
  const { envoyer, maintenant, enLigne } = useContext(LienContexte);
  const attente = etat.pause ? null : (etat.attente ?? null);
  const delai = attente ? delaiPourPasser(prive.joueurId, etat.capitaineId, attente.joueurs) : null;
  const cle = attente ? `${attente.depuis}:${attente.joueurs.join()}` : null;
  const [mur, setMur] = useState<string | null>(null);
  const [demande, setDemande] = useState<string | null>(null);
  useEffect(() => {
    if (!attente || delai === null || cle === null) return;
    const id = setTimeout(() => setMur(cle), Math.max(0, attente.depuis + delai - maintenant()));
    return () => clearTimeout(id);
  }, [attente, delai, cle, maintenant]);
  const noms = attente && delai !== null && cle === mur ? aPasser(etat, attente.joueurs, prive.joueurId) : null;
  if (!noms) return null;
  const fermer = () => setDemande(null);
  return (
    <>
      <button type="button" className="passer-attente" disabled={!enLigne} onClick={() => setDemande(cle)}>Ça traîne{"\u00A0"}? <b>Passer {noms}</b></button>
      {demande === cle && (
        <Dialogue titreId="passer-titre" classe="lobby-confirmation" fermer={fermer} enfants={
          <>
            <h2 id="passer-titre">Passer {noms}{"\u00A0"}?</h2>
            <p className="lobby-sous-titre">Le jeu répond à sa place, sans rien acheter. La partie continue.</p>
            <div className="lobby-confirmation__actions">
              <Bouton variante="secondaire" taille="moyen" data-focus-initial onClick={fermer}>Attendre encore</Bouton>
              <Bouton taille="moyen" onClick={() => { fermer(); envoyer("capitaine:passer", {}); }}>Passer</Bouton>
            </div>
          </>
        } />
      )}
    </>
  );
}
