"use client";

// Les choix du tour : quelle route, qui viser, quel objet gagné, et la réponse à un événement du plateau.

import { useContext, useState } from "react";
import {
  dureeMs,
  type ActionAttendue,
  type EtatPrive,
  type EtatPublic,
  type IdObjet,
  type JoueurPublic,
} from "@blink/shared";
import { Bouton, Choix, Icone, Ligne } from "../composants";
import { Piece, Pion } from "../da";
import { pluriel, rangOrdinal } from "../lib/format";
import { OBJET } from "../lib/libelles";
import { EcranAction, ImageObjet, LienContexte, rappelEvenement, Tuile, useEnvoi, vibrer } from "./commun";
import { IconeCase, NOM_CASE } from "./IconeCase";
import { CartePartie, navettesAQuai, plateauDe } from "./CartePartie";
import type { Cliche } from "./carte";
import { actionChoisirRoute, choixDeRoute, notesDeRoute, tracerRoute } from "./tour";

type Action<T extends ActionAttendue["type"]> = Extract<ActionAttendue, { type: T }>;

// ---------- Route ----------

const LETTRES = ["A", "B", "C", "D"];

/** Chaque route sur la carte, avec sa lettre ; dessous, un bouton par route avec la même lettre. On touche l’un ou l’autre. */
export function Route({ action, etat, moi, montre }: { action: Action<"route">; etat: EtatPublic; moi: JoueurPublic; montre: Cliche }) {
  const { enLigne } = useContext(LienContexte);
  const { enCours, envoyer } = useEnvoi(`${etat.tour}:${etat.joueurActifId}:${action.choix.map((c) => c.direction).join()}`);
  const plateau = plateauDe(etat);
  const manque = moi.prixBlink === undefined ? null : moi.prixBlink - moi.pieces;
  const { tournesol, pousses = [], peage, citerne } = etat.plateau;
  // Trop pauvre pour tourner le Tournesol : à la Clairière, la route ouverte est la seule, donc certaine.
  const cote = tournesol && moi.pieces < tournesol.prix ? tournesol.cote : null;
  const routes = choixDeRoute(action).map((c, i) => {
    const trace = tracerRoute(plateau, c.chemin, etat.plateau.caseBlink, navettesAQuai(etat), moi.position, cote);
    const notes = notesDeRoute(trace, { manque, nom: c.nom, moi, joueurs: etat.joueurs, pousses, peage, citerne });
    return { ...c, lettre: LETTRES[i] ?? String(i + 1), trace, notes };
  });
  const partir = (id: string) => {
    const route = routes.find((r) => r.prochaineCase === id);
    if (!route || !enLigne || enCours !== null) return;
    vibrer(20);
    envoyer(id, actionChoisirRoute(route));
  };
  return (
    <EcranAction titre={"Quelle route\u00A0?"} sousTitre={rappelEvenement(etat)} finA={etat.phaseFinA} dureeMs={dureeMs("route_max")}>
      {moi.position && (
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
              {r.notes.map((n) => <span key={n}>{n}</span>)}
            </span>
            {type && <IconeCase type={type} taille={40} />}
          </button>
        );
      })}
    </EcranAction>
  );
}

// ---------- Choix d’une cible ----------

/** Ce qui aide à viser : la bourse pour chiper, sinon la place au classement. */
function detailCible(objet: IdObjet, j: JoueurPublic) {
  if (j.effets.includes("bouclier")) return "Bouclier";
  return objet === "main_baladeuse" ? <><Piece taille={18} />{j.pieces}</> : j.rang ? rangOrdinal(j.rang) : null;
}

export function Cible({ action, etat }: { action: Action<"cible">; etat: EtatPublic }) {
  const joueurs = action.ciblesPossibles.map((id) => etat.joueurs.find((j) => j.id === id)).filter((j): j is JoueurPublic => !!j);
  const { enCours, envoyer } = useEnvoi(`${etat.tour}:${action.objet}`);
  return (
    <EcranAction titre={"Qui vises-tu\u00A0?"} sousTitre={OBJET[action.objet].effet} finA={etat.phaseFinA} dureeMs={dureeMs("choix_max")}>
      <div className="cibles" role="group" aria-label="Joueurs">
        {joueurs.map((j) => (
          <Tuile
            key={j.id}
            classe="cible"
            visuel={<Pion astre={j.astre} couleur={j.couleur} taille={40} vivant={false} />}
            nom={j.pseudo}
            detail={detailCible(action.objet, j)}
            attente={enCours === j.id}
            desactivee={enCours !== null}
            surAppui={() => envoyer(j.id, { type: "utiliser_objet", objet: action.objet, cible: j.id })}
          />
        ))}
      </div>
      <Bouton variante="secondaire" taille="moyen" large disabled={enCours !== null} onClick={() => envoyer("de", { type: "lancer_de" })}>
        Le garder et lancer le dé
      </Bouton>
    </EcranAction>
  );
}

// ---------- Objet gratuit du gagnant du mini-jeu ----------

export function ObjetGratuit({ action, prive, etat }: { action: Action<"objet_gratuit">; prive: EtatPrive; etat: EtatPublic }) {
  const [aJeter, setAJeter] = useState<IdObjet | null>(null);
  const { enCours, envoyer } = useEnvoi(`${etat.tour}:${prive.inventaire.join()}`);
  const plein = !!action.inventairePlein;
  const etapeJeter = plein && !aJeter;
  const objets = etapeJeter ? prive.inventaire : action.propositions;
  const sousTitre = etapeJeter ? "Tu en as déjà 3. Lequel jettes-tu\u00A0?" : "Lequel prends-tu\u00A0?";
  return (
    <EcranAction titre="Objet gagné" sousTitre={sousTitre} finA={etat.phaseFinA}>
      <div className="offres" role="group" aria-label={sousTitre}>
        {objets.map((id, i) => (
          <Ligne
            key={`${id}-${i}`}
            debut={<ImageObjet id={id} />}
            titre={OBJET[id].nom}
            detail={OBJET[id].effet}
            choisie={enCours === id}
            desactivee={enCours !== null && enCours !== id}
            surAppui={() => {
              vibrer(20);
              if (etapeJeter) setAJeter(id);
              else envoyer(id, { type: "choisir_objet_gratuit", objet: id, ...(plein && aJeter ? { jeter: aJeter } : {}) });
            }}
          />
        ))}
      </div>
      {plein &&
        (aJeter ? (
          <Bouton variante="secondaire" taille="moyen" large disabled={enCours !== null} onClick={() => setAJeter(null)}>Retour</Bouton>
        ) : (
          <Bouton variante="secondaire" taille="moyen" large disabled={enCours !== null} onClick={() => envoyer("refus", { type: "refuser_objet_gratuit" })}>
            Prendre 3{"\u00A0"}pièces
          </Bouton>
        ))}
    </EcranAction>
  );
}

// ---------- Événement du plateau : un choix secret ----------

/** Écran commun à tous les événements qui demandent un choix : tout vient de `actionAttendue`. */
export function EvenementChoix({ action, etat }: { action: Action<"evenement">; etat: EtatPublic }) {
  const { enLigne } = useContext(LienContexte);
  const { enCours, envoyer } = useEnvoi(`${etat.tour}:${action.evenement}`);
  return (
    <EcranAction titre={action.titre} sousTitre={action.consigne} finA={etat.phaseFinA}>
      <Choix
        etiquette={action.titre}
        variante="cartes"
        colonnes={1}
        options={action.options.map((o) => ({ valeur: o.id, libelle: o.libelle, detail: o.detail }))}
        valeur={enCours}
        verrouille={enCours !== null || !enLigne}
        surChoix={(option) => {
          vibrer(20);
          envoyer(option, { type: "repondre_evenement", option });
        }}
      />
    </EcranAction>
  );
}

/** Ma réponse est partie : on attend les autres, sans révéler qui a répondu quoi. */
export function EvenementRepondu({ etat }: { etat: EtatPublic }) {
  const e = etat.evenement;
  return (
    <EcranAction titre="C’est noté" sousTitre="Regarde la télé" centre>
      <p className="tel__statut tel__statut--grand" role="status">
        <Icone nom="coche" taille={72} />
        {e?.repondu && e.attendus ? `${e.repondu.length}\u00A0réponse${e.repondu.length > 1 ? "s" : ""} sur ${e.attendus}` : "En attente des autres"}
      </p>
    </EcranAction>
  );
}
