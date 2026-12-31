"use client";

// Les choix du tour : quelle route, qui viser, quel objet gagné, et la réponse à un événement du plateau.

import { useContext, useState } from "react";
import { palierDuels, type ActionAttendue, type EtatPrive, type EtatPublic, type IdObjet, type JoueurPublic } from "@blink/shared";
import { Choix, DemandeAction, EcranCentre } from "../composants";
import { Piece, Pion } from "../da";
import { insecables, pluriel, rangOrdinal } from "../lib/format";
import { OBJET } from "../lib/libelles";
import { ImageObjet, LienContexte, rappelEvenement, regardCible, Tuile, useEnvoi, vibrer } from "./commun";
import { Devant } from "./Demandes";
import { FicheObjet } from "./FicheObjet";
import { IconeCase, NOM_CASE } from "./IconeCase";
import { CartePartie, plateauDe } from "./CartePartie";
import type { Cliche } from "./carte";
import { estArrivee, navettesAQuai } from "./parcours";
import { actionChoisirRoute, blinkParRoute, choixDeRoute, notesDeRoute, notesDuServeur, tracerRoute } from "./tour";

type Action<T extends ActionAttendue["type"]> = Extract<ActionAttendue, { type: T }>;

// ---------- Route ----------

const LETTRES = ["A", "B", "C", "D"];

/**
 * À l’écran, le Blink puis ce qui coûte ou rapporte. Les lieux traversés sont dessinés juste au-dessus : on ne les écrit que s’il
 * n’y a rien d’autre à dire. La note complète reste dans le nom du bouton.
 */
function aLire(notes: readonly string[]): string[] {
  const utiles = notes.filter((n) => !/^(Passe par|Autre choix)/.test(n));
  return (utiles.length > 0 ? utiles : notes.slice(0, 1)).map((n) => n.replace(", le plus court", ""));
}

/** Chaque route sur la carte, avec sa lettre ; dessous, un bouton par route avec la même lettre. On touche l’un ou l’autre. */
export function Route({ action, etat, moi, montre }: { action: Action<"route">; etat: EtatPublic; moi: JoueurPublic; montre: Cliche }) {
  const { enLigne } = useContext(LienContexte);
  const cle = `route:${etat.tour}:${etat.joueurActifId}:${action.choix.map((c) => c.direction).join()}`;
  const { enCours, envoyer } = useEnvoi(cle);
  const plateau = plateauDe(etat);
  const manque = moi.prixBlink === undefined ? null : moi.prixBlink - moi.pieces;
  const { tournesol, pousses = [], citerne } = etat.plateau;
  // Trop pauvre pour tourner le Tournesol : à la Clairière, la route ouverte est la seule, donc certaine.
  const cote = tournesol && moi.pieces < tournesol.prix ? tournesol.cote : null;
  const proposees = choixDeRoute(action);
  const blinks = blinkParRoute(plateau, moi.position, proposees.map((c) => c.prochaineCase), etat.plateau.caseBlink, navettesAQuai(etat), tournesol?.cote ?? null, Math.max(...proposees.map((c) => c.chemin.length)));
  const routes = proposees.map((c, i) => {
    const trace = tracerRoute(plateau, c.chemin, etat.plateau.caseBlink, navettesAQuai(etat), moi.position, cote);
    // Sans le plateau, on ne sait rien des cases : le serveur, lui, a dit où passe la route.
    const notes = plateau === null ? notesDuServeur(c).map(insecables) : notesDeRoute(trace, { manque, nom: c.nom, moi, joueurs: etat.joueurs, pousses, citerne, duels: estArrivee(etat, palierDuels(plateau)), ...blinks[i] });
    return { ...c, lettre: LETTRES[i] ?? String(i + 1), trace, notes };
  });
  const partir = (id: string) => {
    const route = routes.find((r) => r.prochaineCase === id);
    if (!route || !enLigne || enCours !== null) return;
    vibrer(20);
    envoyer(id, actionChoisirRoute(route));
  };
  return (
    <DemandeAction cle={cle} variante="serree" inerte={!enLigne} titre={"Quelle route\u00A0?"} detail={rappelEvenement(etat)}>
      {plateau && moi.position && (
        <div className="carte-route">
          <CartePartie
            etat={etat}
            montre={montre}
            moiId={moi.id}
            trajets={routes.map((r) => ({ id: r.prochaineCase, repere: r.lettre, cases: [moi.position!, ...r.chemin], certaines: r.trace.certaines + 1 }))}
            trajetChoisi={enCours}
            surTrajet={partir}
          />
        </div>
      )}
      {routes.map((r, i) => {
        const arrivee = r.trace.etapes.at(-1);
        const type = arrivee?.blink ? "blink" : (arrivee?.type ?? null);
        const sure = r.trace.certaines === r.trace.etapes.length;
        return (
          <button
            key={r.prochaineCase}
            type="button"
            className={`bp-route bp-route--${i + 1}`}
            aria-label={[`Route ${r.lettre}\u00A0: ${r.nom}`, r.prix !== null && pluriel(r.prix, "pièce", "pièces"), r.vers && !r.nom.toLowerCase().endsWith(r.vers.toLowerCase()) && r.vers, ...r.notes, type && `${sure ? "arrivée" : "arrivée possible"}\u00A0: ${NOM_CASE[type]}`].filter(Boolean).join(", ")}
            aria-busy={enCours === r.prochaineCase || undefined}
            disabled={enCours !== null && enCours !== r.prochaineCase}
            onClick={() => partir(r.prochaineCase)}
          >
            <span className="bp-route__lettre">{r.lettre}</span>
            <span className="bp-route__texte">
              <b>{r.nom}</b>
              {r.prix !== null && <span className="bp-route__prix"><Piece taille={22} />{[r.prix, r.vers].filter(Boolean).join(", ")}</span>}
              {aLire(r.notes).slice(0, r.prix === null ? 2 : 1).map((n) => <span key={n}>{n}</span>)}
            </span>
            {type && <IconeCase type={type} taille={40} />}
          </button>
        );
      })}
    </DemandeAction>
  );
}

// ---------- Choix d’une cible ----------

/** Ce qui aide à viser : la bourse pour chiper, sinon la place au classement. */
function detailCible(objet: IdObjet, j: JoueurPublic) {
  if (j.effets.includes("bouclier")) return "Bouclier";
  return objet === "main_baladeuse" ? <><Piece taille={18} />{j.pieces}</> : j.rang ? rangOrdinal(j.rang) : null;
}

export function Cible({ action, etat }: { action: Action<"cible">; etat: EtatPublic }) {
  const { enLigne } = useContext(LienContexte);
  const joueurs = action.ciblesPossibles.map((id) => etat.joueurs.find((j) => j.id === id)).filter((j): j is JoueurPublic => !!j);
  const cle = `cible:${etat.tour}:${action.objet}`;
  const { enCours, envoyer } = useEnvoi(cle);
  // À peu de joueurs, mon pion et l’objet tiennent la scène, les cibles restent sous le pouce. Au-delà, les visages ont la place.
  const scene = joueurs.length <= 4;
  const vise = joueurs.findIndex((j) => j.id === enCours);
  return (
    <DemandeAction
      cle={cle}
      variante={scene ? "ample" : "serree"}
      inerte={!enLigne}
      titre={<span className="cible__titre">{"Qui vises-tu\u00A0?"}</span>}
      phrase={OBJET[action.objet].effet}
      regard="malin"
      visuel={scene ? <Devant regard="malin"><ImageObjet id={action.objet} taille={150} /></Devant> : undefined}
      secondaire={{ libelle: "Le garder et lancer le dé", etat: enCours === "de" ? "attente" : "repos", desactivee: enCours !== null, surAppui: () => envoyer("de", { type: "lancer_de" }) }}
    >
      <div className="cibles" role="group" aria-label="Joueurs">
        {joueurs.map((j, i) => (
          <Tuile
            key={j.id}
            classe="cible"
            visuel={<Pion astre={j.astre} couleur={j.couleur} taille={64} delai={((i + 1) * 0.37) % 1} regard={regardCible(i, vise, joueurs.length)} />}
            nom={j.pseudo}
            detail={detailCible(action.objet, j)}
            attente={enCours === j.id}
            desactivee={enCours !== null}
            surAppui={() => envoyer(j.id, { type: "utiliser_objet", objet: action.objet, cible: j.id })}
          />
        ))}
      </div>
    </DemandeAction>
  );
}

// ---------- Objet gratuit du gagnant du mini-jeu ----------

/** L’objet d’abord, expliqué ; puis, si le sac est plein, celui qu’on laisse. Rien ne part sans le gros bouton. */
export function ObjetGratuit({ action, prive, etat }: { action: Action<"objet_gratuit">; prive: EtatPrive; etat: EtatPublic }) {
  const { enLigne } = useContext(LienContexte);
  const [choisi, setChoisi] = useState(0);
  const [etape, setEtape] = useState<"prendre" | "laisser">("prendre");
  const [aJeter, setAJeter] = useState<number | null>(null);
  const cle = `gratuit:${etat.tour}:${etat.joueurActifId}:${prive.inventaire.join()}`;
  const { enCours, envoyer } = useEnvoi(cle);
  const plein = !!action.inventairePlein;
  const laisse = plein && etape === "laisser";
  const objet = action.propositions[choisi] ?? action.propositions[0];
  const jete = aJeter === null ? undefined : prive.inventaire[aJeter];
  if (!objet) return null;
  const objets = laisse ? prive.inventaire : action.propositions;
  return (
    <DemandeAction
      cle={`${cle}:${etape}`}
      variante="serree"
      inerte={!enLigne}
      titre={laisse ? "Lequel laisses-tu\u00A0?" : "Objet gagné\u00A0!"}
      phrase={laisse ? "Ton sac est plein." : objets.length > 1 ? "Lequel prends-tu\u00A0?" : "Il est pour toi."}
      regard={laisse ? "decu" : "surpris"}
      principal={
        laisse
          ? { libelle: "Échanger", etiquette: jete ? `Échanger ${OBJET[jete].nom} contre ${OBJET[objet].nom}` : "Choisis lequel laisser", desactivee: !jete || enCours !== null, etat: enCours === objet ? "attente" : "repos", surAppui: () => jete && envoyer(objet, { type: "choisir_objet_gratuit", objet, jeter: jete }) }
          : { libelle: "Prendre", desactivee: enCours !== null, etat: enCours === objet ? "attente" : "repos", surAppui: () => (plein ? setEtape("laisser") : envoyer(objet, { type: "choisir_objet_gratuit", objet })) }
      }
      secondaire={plein ? { libelle: "3\u00A0pièces à la place", desactivee: enCours !== null, etat: enCours === "refus" ? "attente" : "repos", surAppui: () => envoyer("refus", { type: "refuser_objet_gratuit" }) } : undefined}
    >
      <div className="objets objets--choix" role="group" aria-label={laisse ? "Tes objets" : "Objets gagnés"}>
        {objets.map((id, i) => (
          <FicheObjet key={`${id}-${i}`} id={id} choisi={i === (laisse ? aJeter : choisi)} ouverte={!laisse && choisi === i} desactivee={enCours !== null} surAppui={() => (laisse ? setAJeter(i) : setChoisi(i))} />
        ))}
      </div>
    </DemandeAction>
  );
}

// ---------- Événement du plateau : un choix secret ----------

/** Écran commun à tous les événements qui demandent un choix : tout vient de `actionAttendue`. */
export function EvenementChoix({ action, etat }: { action: Action<"evenement">; etat: EtatPublic }) {
  const { enLigne } = useContext(LienContexte);
  const cle = `evenement:${etat.tour}:${action.evenement}`;
  const { enCours, envoyer } = useEnvoi(cle);
  return (
    <DemandeAction cle={cle} inerte={!enLigne} titre={action.titre} phrase={action.consigne}>
      <Choix
        etiquette={action.titre}
        variante="cartes"
        colonnes={1}
        options={action.options.map((o) => ({ valeur: o.id, libelle: o.libelle, detail: o.detail }))}
        valeur={enCours}
        verrouille={enCours !== null}
        surChoix={(option) => {
          vibrer(20);
          envoyer(option, { type: "repondre_evenement", option });
        }}
      />
    </DemandeAction>
  );
}

/** Ma réponse est partie : on attend les autres, sans révéler qui a répondu quoi. */
export function EvenementRepondu({ etat }: { etat: EtatPublic }) {
  const e = etat.evenement;
  return (
    <EcranCentre variante="envoye" titre="Regarde la télé" coche>
      <span className="sr-only">C’est noté. {e?.repondu && e.attendus ? `${e.repondu.length}\u00A0réponse${e.repondu.length > 1 ? "s" : ""} sur ${e.attendus}` : "En attente des autres"}</span>
    </EcranCentre>
  );
}
