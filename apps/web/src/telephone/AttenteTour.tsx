"use client";

// Personne ne m’attend : quand vient mon tour, le pion de celui qui joue, et trois onglets toujours là : la carte, les paris,
// mes objets. L’onglet ouvert ne bouge pas quand l’état change ; seule une demande passe par-dessus.

import { useContext, useEffect, useState } from "react";
import { delaiPourPasser, type EtatPrive, type EtatPublic, type JoueurPublic } from "@blink/shared";
import { Bouton, EcranCentre, Feuille, Icone, Onglets, Presence } from "../composants";
import { Pion } from "../da";
import { de, rangOrdinal } from "../lib/format";
import { REGLE_FILANTS } from "../lib/libelles";
import { lieuDe } from "./calculs-attraction";
import { CarteParcours, plateauDe, type MemoireCarte } from "./CartePartie";
import type { Cliche } from "./carte";
import { JaugeBlink, LienContexte, rappelEvenement, useEnvoi } from "./commun";
import { amener, direSac, FicheObjet, PLACES } from "./FicheObjet";
import { cleEnvoiParis, Paris, ResultatPari, type SuiviParis } from "./Paris";
import { estArrivee } from "./parcours";
import { aPasser, phraseActivite, phrasePassage, rangDePassage } from "./tour";

export type NomOnglet = "carte" | "paris" | "objets";

/** Ce qui se passe quand ce n’est pas au tour d’un autre, en une phrase courte. */
const PHASE: Partial<Record<EtatPublic["phase"], string>> = {
  introduction: "La partie commence",
  ordre_passage: "Les dés d’ordre roulent",
  annonce_tour: "Un nouveau tour commence",
  tour_joueur: "C’est ton tour",
  transition_mini_jeu: "Un mini-jeu arrive",
  mini_jeu: "Le mini-jeu est en cours",
  recompenses: "Les gains arrivent",
  bonus_fin: "Les Blinks filants tombent",
};

/** « mini-jeu » ne se coupe pas au trait d’union. */
const sansCouper = (texte: string) => texte.split(/(mini-jeu)/).map((mot, i) => (i % 2 ? <span key={i}>{mot}</span> : mot));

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
  // Le titre dit quand vient mon tour, ou ce qui se passe. « Regarde la télé » ne s’écrit pas au-dessus d’une carte qu’on touche :
  // les yeux du pion le montrent, et les lecteurs d’écran l’entendent.
  const activite = autre ? phraseActivite(etat, actif.pseudo) : (PHASE[etat.phase] ?? "La partie continue");
  const passage = autre ? phrasePassage(etat, moi.id) : rang === null ? null : rang === 1 ? "Tu joues en premier" : `Tu joues en ${rang}e position`;
  const titre = scene ?? passage ?? activite;
  const rappel = rappelEvenement(etat);
  const dessous = scene ? passage : rappel;
  // Qui regarder : celui qui joue ; mon adversaire, si c’est mon duel ; sinon moi, les yeux vers la télé.
  const vedette = autre ? actif : ((etat.etape === "duel" && etat.joueurs.find((j) => j.id === etat.duel?.defenseurId)) || moi);
  const absent = !vedette.estBot && !vedette.connecte;

  // Pas de fonction fermée visible : les paris et la carte n’ont leur onglet que s’ils existent.
  const parisLa = estArrivee(etat, "paris") && (etat.plateau.nouveautes !== undefined || !!prive.pari || !!prive.parisAvance);
  const carteLa = plateauDe(etat) !== null;
  const ouvert: NomOnglet = (onglet === "paris" && !parisLa) || (onglet === "carte" && !carteLa) ? (carteLa ? "carte" : "objets") : onglet;
  const tickets = prive.parisAvance?.tickets.length ?? 0;
  const surLeDe = paris?.attendu ? etat.joueurs.find((j) => j.id === paris.pari?.surJoueurId) : undefined;

  // Tout se joue à la télé, il n’y a plus de tour à préparer.
  if (etat.phase === "bonus_fin") return <EcranCentre variante="envoye" titre="Regarde la télé"><span className="sr-only">{activite}</span></EcranCentre>;

  return (
    <div className="tel__corps attente-tour">
      {/* Plus haut tant que dure un événement, pas seulement quand il s’écrit : la carte ne saute pas entre deux phrases. */}
      <div className={`attente-tour__tete ${rappel ? "attente-tour__tete--rappel" : ""}`}>
        <div key={titre} className="attente-tour__mots">
          <h1>{sansCouper(titre)}</h1>
          <p className="sr-only">{[(scene || !autre) && "Regarde la télé", activite !== titre && activite, scene && rappel].filter(Boolean).join(". ")}</p>
          {dessous && <p>{sansCouper(dessous)}</p>}
        </div>
        <span key={vedette.id} className="attente-tour__pion"><Pion astre={vedette.astre} couleur={vedette.couleur} taille={100} estompe={absent} regard={absent ? "dort" : scene || !autre ? "haut" : "bas"} /></span>
      </div>
      <div className="attente-tour__feuille bp-papier">
        <div className="attente-tour__panneau" id="onglet-parcours" role="tabpanel" aria-label={NOMS[ouvert]}>
          {ouvert === "carte" && <CarteParcours etat={etat} montre={montre} moi={moi} memoire={memoire} />}
          {ouvert === "paris" && paris && <Paris suivi={paris} envoi={envoi} etat={etat} moi={moi} />}
          {ouvert === "objets" && <MesObjets prive={prive} moi={moi} etat={etat} />}
        </div>
        <Presence>{surLeDe && ouvert !== "paris" && <AppelPari pseudo={surLeDe.pseudo} parier={() => surOnglet("paris")} passer={envoi.enCours === null ? () => envoi.envoyer("passer", { type: "passer_pari" }) : undefined} />}</Presence>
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
      <Presence>{paris?.resultat && <ResultatPari key={paris.resultat.cle} resultat={paris.resultat} moi={moi} enPause={!!etat.pause} fini={paris.resultatVu} />}</Presence>
    </div>
  );
}

const NOMS: Record<NomOnglet, string> = { carte: "Carte", paris: "Paris", objets: "Mes objets" };

/** Un pari s’ouvre pendant qu’on touche la carte : la rangée pousse ses boutons, et n’écoute qu’une fois en place. */
function AppelPari({ pseudo, parier, passer }: { pseudo: string; parier: () => void; passer: (() => void) | undefined }) {
  const [pret, setPret] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setPret(true), 350);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className="appel-pari" inert={!pret}>
      <p>Un pari sur le dé {de(pseudo)}<b>{pseudo}</b>{"\u00A0"}?</p>
      <Bouton taille="moyen" onClick={parier}>Parier</Bouton>
      <Bouton variante="secondaire" taille="moyen" disabled={!passer} onClick={passer}>Je passe</Bouton>
    </div>
  );
}

// ---------- Mes objets ----------

/** Mon sac, expliqué, et ma place dans les Blinks filants. */
export function MesObjets({ prive, moi, etat }: { prive: EtatPrive; moi: JoueurPublic; etat: EtatPublic }) {
  const [ouvert, setOuvert] = useState<number | null>(null);
  // Mes meilleures places d’abord, puis les titres où je ne suis pas encore classé.
  const filants = [...(prive.blinksFilants ?? [])].sort((a, b) => (a.rang || 99) - (b.rang || 99));
  const n = prive.inventaire.length;
  return (
    <div className="mes-objets">
      <span className="sr-only">{n} sur {PLACES}</span>
      {n === 0 ? (
        <div className="onglet-vide">
          <Pion astre={moi.astre} couleur={moi.couleur} taille={132} regard="bas" />
          <p>Ton sac est vide.<span className="sr-only"> {estArrivee(etat, "boutique") ? "La boutique vend des objets, les mini-jeux en font gagner." : "Les mini-jeux font gagner des objets."}</span></p>
        </div>
      ) : (
        <div className="objets" role="group" aria-label={direSac(prive.inventaire)}>
          {prive.inventaire.map((id, i) => <FicheObjet key={`${id}-${i}`} id={id} ouverte={ouvert === i} surAppui={() => setOuvert(ouvert === i ? null : i)} />)}
          {/* Les places libres se voient, plus basses que les objets. */}
          {n < PLACES && <p className="objets__libres" aria-hidden="true">{Array.from({ length: PLACES - n }, (_, i) => <i key={i} />)}</p>}
        </div>
      )}
      <JaugeBlink joueur={moi} />
      {filants.length > 0 && (
        <details className="mes-filants" onToggle={(e) => e.currentTarget.open && amener(e.currentTarget, "start")}>
          <summary>Blinks filants<Icone nom="bas" taille={24} /></summary>
          <p>{REGLE_FILANTS}</p>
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
  const fermer = () => setDemande(null);
  const endormi = etat.joueurs.find((j) => j.id !== prive.joueurId && attente?.joueurs.includes(j.id));
  return (
    <>
      <Presence>{noms && <button type="button" className="passer-attente" disabled={!enLigne} onClick={() => setDemande(cle)}>Ça traîne{"\u00A0"}? <b>Passer {noms}</b></button>}</Presence>
      <Presence>
        {noms && demande === cle && (
          <Feuille titre={`Passer ${noms}\u00A0?`} fermer={fermer} regard="dort" {...(endormi && { joueur: endormi })}>
            <p>Le jeu répond à sa place, sans rien acheter. La partie continue.</p>
            <Bouton large data-focus-initial onClick={fermer}>Attendre encore</Bouton>
            <Bouton large variante="secondaire" onClick={() => { fermer(); envoyer("capitaine:passer", {}); }}>Passer</Bouton>
          </Feuille>
        )}
      </Presence>
    </>
  );
}
