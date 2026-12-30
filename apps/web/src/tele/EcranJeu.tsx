"use client";

// Calque Next posé sur le plateau Godot : le compte à rebours de l’étape en cours, dans ses dernières secondes.
// Tout le reste (scores, carte du joueur, étal de la boutique et son temps restant) est dessiné par Godot.
// Sans Godot, la page raconte le tour elle-même : à qui de jouer, ce qu’il fait, ce que chacun possède, et la boutique.

import type { CSSProperties } from "react";
import type { EtapeTourJoueur, EtatPublic, Evenement, IdJoueur, JoueurPublic } from "@blink/shared";
import { Annonce, Colline, PionJoueur, Presence } from "../composants";
import { Blink, De, Piece, type Regard } from "../da";
import { ImageObjet } from "../da/objet";
import { insecables, pluriel, rangOrdinal } from "../lib/format";
import { OBJET } from "../lib/libelles";
import { lieuDe } from "../telephone/calculs-attraction";
import { phraseActivite } from "../telephone/tour";
import { Avoir } from "./Rangee";

/** Le compte à rebours n’apparaît qu’à la fin : avant, il n’aide personne et charge l’écran. */
const COMPTE_VISIBLE_S = 10;

export function EcranJeu({ etat, journal = [], secondes, plateauPret }: { etat: EtatPublic; journal?: readonly Evenement[]; secondes: number | null; plateauPret: boolean }) {
  const enStation = etat.phase === "tour_joueur" && etat.etape === "station" && !!etat.station;
  // l’étal en 3D a sa propre barre de temps
  const compte = secondes !== null && secondes <= COMPTE_VISIBLE_S && etat.phase === "tour_joueur" && !(enStation && plateauPret);
  return (
    <div className="jeu-calque">
      {!plateauPret && (enStation ? <StationDeSecours etat={etat} /> : <TourSansPlateau etat={etat} journal={journal} />)}
      {compte && (
        <span className={`jeu__compte ${secondes <= 3 ? "jeu__compte--urgent" : ""}`} role="timer" aria-label={`${secondes} secondes`}>
          <span key={secondes} className="bp-chiffre">{secondes}</span>
        </span>
      )}
    </div>
  );
}

/** Où vont les yeux de celui qui joue : son téléphone, le dé, la route… */
const YEUX: Record<EtapeTourJoueur, Regard> = { annonce: "clin", choix: "bas", de: "haut-droite", deplacement: "droite", route: "concentre", blink: "surpris", halte: "concentre", station: "bas", attraction: "malin", case: "surpris", duel: "concentre", fin: "clin" };

/** Le mot du moment, et qui le joue en haut de la colline. Personne : c’est le Blink qu’on y voit. `suites` : ce qui est arrivé depuis le dernier pas. */
function momentDuTour(etat: EtatPublic, suites: readonly Evenement[]): { titre: string; suite: string; vedettes: readonly IdJoueur[] } {
  const { phase, etape, joueurActifId: id, duel, attraction, evenement } = etat;
  const nom = (x: IdJoueur | null) => etat.joueurs.find((j) => j.id === x)?.pseudo ?? "";
  const [premier] = etat.ordre;
  if (phase === "ordre_passage") return premier ? { titre: nom(premier), suite: "commence", vedettes: [premier] } : { titre: "Égalité", suite: "On relance le dé", vedettes: [] };
  if (id === null) return phase === "annonce_tour" && evenement ? { titre: evenement.nom, suite: insecables(evenement.texte), vedettes: [] } : { titre: `Tour ${etat.tour}`, suite: `sur ${etat.reglages.toursTotal}`, vedettes: [] };
  if (etape === "duel" && duel) {
    const fini = suites.find((e) => e.type === "duel_resultat");
    const suite = !fini ? `${nom(duel.attaquantId)} contre ${nom(duel.defenseurId)}` : fini.gagnantId ? `${nom(fini.gagnantId)} gagne ${pluriel(fini.montant, "pièce", "pièces")}` : "Égalité";
    return { titre: "Duel", suite, vedettes: [duel.attaquantId, duel.defenseurId] };
  }
  const delta = suites.reduce((n, e) => (e.type === "pieces" && e.joueurId === id ? n + e.delta : n), 0);
  const phrase = phraseActivite(etat, nom(id));
  const suite = suites.some((e) => e.type === "blink_achete") ? "gagne un Blink"
    : etape === "attraction" && attraction ? `est ${lieuDe(attraction)}`
    : etape === "case" || etape === "fin" ? (suites.find((e) => e.type === "chaos")?.libelle ?? (delta ? `${delta > 0 ? "gagne" : "perd"} ${pluriel(Math.abs(delta), "pièce", "pièces")}` : etape === "fin" ? "a joué" : "découvre sa case"))
    : phrase.startsWith(nom(id)) ? phrase.slice(nom(id).length + 1) : "à toi de jouer";
  return { titre: nom(id), suite, vedettes: [id] };
}

/** Celui qui joue est monté en haut de la colline, son dé à côté de lui ; les autres le regardent, leurs Blinks et leurs pièces au-dessus de la tête. */
function TourSansPlateau({ etat, journal }: { etat: EtatPublic; journal: readonly Evenement[] }) {
  const { titre, suite, vedettes } = momentDuTour(etat, journal.slice(journal.findLastIndex((e) => e.type === "pas") + 1));
  const lance = etat.etape !== "annonce" && etat.etape !== "choix";
  const des = (id: IdJoueur) => etat.duel ? [etat.duel.valeurs[id] ?? []].flat() : lance ? (journal.flatMap((e) => (e.type === "de" && e.joueurId === id ? [e.valeurs] : [])).at(-1) ?? []) : [];
  const enHaut = vedettes.flatMap((id) => etat.joueurs.find((j) => j.id === id) ?? []);
  // L’ordre de passage : son rang, ou à égalité le dé qu’il vient de faire.
  const jets = journal.flatMap((e) => (e.type === "ordre_passage" ? [e.valeurs] : [])).at(-1);
  const mot = (j: JoueurPublic) => etat.phase !== "ordre_passage" ? <Avoir {...j} /> : etat.ordre.length > 0 ? rangOrdinal(etat.ordre.indexOf(j.id) + 1) : jets?.[j.id];
  return (
    <div className="tele-ecran tele-ecran--sol tour-seul" data-sol={etat.plateau.crepuscule ? "lilas" : "ciel"}>
      {etat.joueurActifId && <p className="tour-seul__numero">Tour {etat.tour} sur {etat.reglages.toursTotal}</p>}
      {/* L’annonce dit déjà son nom : le titre saute à sa place quand elle se referme. */}
      {etat.etape !== "annonce" && <h1 className="tele-titre" key={titre}>{titre}</h1>}
      {etat.etape !== "annonce" && <p className="tele-consigne" key={`${titre} ${etat.etape}`} role="status">{suite}</p>}
      <Colline
        joueurs={etat.joueurs.filter((j) => !vedettes.includes(j.id))}
        vers={0.5}
        mots={new Map(etat.joueurs.map((j) => [j.id, mot(j)]))}
        sommet={
          <div className="tour-seul__sommet" key={vedettes.join()}>
            {enHaut.length === 0 && <Blink largeur={440} demo />}
            {enHaut.map((j) => (
              <div className="tour-seul__vedette" key={j.id}>
                <b className="tour-seul__mot">{mot(j)}</b>
                <span className={etat.etape === "deplacement" ? "tour-seul__pion tour-seul__pion--avance" : "tour-seul__pion"}><PionJoueur joueur={j} regard={etat.etape ? YEUX[etat.etape] : "clin"} /></span>
                <span className="tour-seul__des">{des(j.id).map((v, i) => <De key={i} valeur={v} taille={170} />)}</span>
              </div>
            ))}
          </div>
        }
      />
      <Presence>{etat.etape === "annonce" && enHaut[0] && <Annonce variante="lentille" joueur={enHaut[0]} surtitre="C’est à" titre={enHaut[0].pseudo} />}</Presence>
    </div>
  );
}

function StationDeSecours({ etat }: { etat: EtatPublic }) {
  const acheteur = etat.joueurs.find((j) => j.id === etat.station?.presents[0]);
  const offres = etat.station?.offres ?? [];
  const large = offres.length <= 6;
  return (
    <div className="tele-ecran tele-ecran--sol" data-sol="menthe" role="status" style={acheteur && ({ "--joueur": `var(--j-${acheteur.couleur})` } as CSSProperties)}>
      <div className="etal__titre">
        {acheteur && <PionJoueur joueur={acheteur} regard="bas" />}
        <h2 className="tele-titre tele-titre--moyen">La boutique</h2>
      </div>
      <ul className={large ? "etal etal--large" : "etal"}>
        {offres.map((o) => (
          <li key={o.objet} className={o.stock > 0 ? "etal__objet" : "etal__objet etal__objet--epuise"} data-regarde={o.objet === etat.station?.regarde || undefined}>
            <ImageObjet id={o.objet} taille={large ? 240 : 200} />
            <b>{OBJET[o.objet].nom}</b>
            {o.stock > 0 ? <span className="etal__prix">{o.prixRemise ?? o.prix}<Piece taille={58} /></span> : <span className="etal__prix etal__prix--epuise">Épuisé</span>}
          </li>
        ))}
      </ul>
      {offres.length <= 3 && <Colline joueurs={etat.joueurs.filter((j) => j !== acheteur)} />}
    </div>
  );
}
