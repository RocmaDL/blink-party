"use client";

// Film de présentation (/presentations/<id>.mp4), par-dessus tout l’écran de jeu, et bandeau de l’entraînement. Le film a sa
// propre voix ; la musique s’efface dessous. Fichier absent ou illisible : une carte avec le titre, le résumé et un dessin,
// que le serveur laisse le temps de lire. L’état n’a plus de présentation : l’écran se démonte, le film s’arrête net.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { EtatPublic, IdObjet, PresentationPublique, VoteDePassage } from "@blink/shared";
import { Annonce, Icone, Tetes } from "../composants";
import { Blink, Mira } from "../da";
import { ImageObjet } from "../da/objet";
import { surGeste } from "../lib/gestes";
import { platineFilm } from "../lib/platines";
import { adresseFilm, compteVote, positionDuFilm } from "../lib/presentation";
import { abonnerSon, lireSonCoupe } from "../lib/son";
import { baisserFond } from "../lib/sons";
import { trouverMiniJeu } from "../mini-jeux";
import "../styles/presentation.css";

/** Part de son volume que la musique garde sous le film, qui a la sienne. */
const MUSIQUE_SOUS_FILM = 0.1;
/** Le film ne part pas aussitôt : son titre s’ouvre ; il tarde encore : la carte prend sa place en attendant. */
const TITRE_MS = 150;
const LENT_MS = 1_200;
/** Toujours rien : on n’attend plus. */
const BLOQUE_MS = 8_000;

/** Les trois objets vendus à l’ouverture de la boutique. */
const OBJETS_DE_DEPART: readonly IdObjet[] = ["de_double", "bouclier", "peau_de_banane"];

export interface PropsPresentationTele {
  presentation: PresentationPublique;
  etat: EtatPublic;
  /** Vue du mini-jeu présenté : son dessin d’introduction sert sur la carte de repli. */
  vue: unknown;
  maintenant: () => number;
  /** Prévient le serveur : film fini, ou impossible à jouer. */
  surFin?: (id: string, fin: "finie" | "absente") => void;
}

function Dessin({ id, etat, vue, maintenant }: { id: string; etat: EtatPublic; vue: unknown; maintenant: () => number }) {
  const mod = etat.miniJeu?.id === id ? trouverMiniJeu(id) : null;
  if (mod && vue !== null && vue !== undefined) return <div className="clin__scene"><div className="clin__cadre"><mod.Tele vue={vue} etat={etat} maintenant={maintenant} envoyer={() => undefined} /></div></div>;
  return (
    <div className="presentation__dessin" aria-hidden="true">
      {id === "objets" ? OBJETS_DE_DEPART.map((o) => <ImageObjet key={o} id={o} taille={320} />) : id === "intro" ? <Blink largeur={560} demo /> : <Mira taille={420} />}
    </div>
  );
}

export function PresentationTele({ presentation, etat, vue, maintenant, surFin }: PropsPresentationTele) {
  const { id, titre, resume, finA } = presentation;
  const video = useRef<HTMLVideoElement>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const ditFini = useRef(false);
  /** Le navigateur a refusé le son : il viendra au premier appui sur la télé. */
  const sonRefuse = useRef(false);
  const [joue, setJoue] = useState(false);
  const [panne, setPanne] = useState(false);
  const [attente, setAttente] = useState<"" | "titre" | "carte">("");
  const coupe = useSyncExternalStore(abonnerSon, lireSonCoupe, () => true);
  const pause = Boolean(etat.pause);

  const prevenir = useCallback((fin: "finie" | "absente") => {
    if (ditFini.current) return;
    ditFini.current = true;
    if (fin === "absente") setPanne(true);
    surFin?.(id, fin);
  }, [id, surFin]);

  // Le même lecteur sert à tous les films : Safari ne donne le son qu’à celui qui a été débloqué par un appui.
  const heure = useRef({ finA, maintenant });
  useEffect(() => {
    heure.current = { finA, maintenant };
  }, [finA, maintenant]);
  useEffect(() => {
    const place = cadre.current;
    if (!place) return;
    const v = platineFilm().prendre(adresseFilm(id));
    video.current = v;
    v.className = "presentation__film";
    v.setAttribute("aria-label", resume);
    v.onloadedmetadata = () => {
      const position = positionDuFilm({ dureeS: v.duration, finA: heure.current.finA, maintenant: heure.current.maintenant() });
      if (position > 0) v.currentTime = position;
    };
    v.onplaying = () => {
      v.className = "presentation__film presentation__film--visible";
      setJoue(true);
    };
    v.onended = () => prevenir("finie");
    v.onerror = () => prevenir("absente");
    place.append(v);
    return () => {
      v.onloadedmetadata = v.onplaying = v.onended = v.onerror = null;
      video.current = null;
      v.remove();
      platineFilm().toutVider();
    };
  }, [id, resume, prevenir]);

  // Lecture, avec le son si le navigateur le veut bien : sinon le film part muet, et parle au premier appui sur la télé.
  useEffect(() => {
    const v = video.current;
    if (!v || pause || panne || ditFini.current) return;
    let ici = true;
    const lancer = (muet: boolean): void => {
      v.muted = muet || lireSonCoupe();
      v.play().catch((e: unknown) => {
        if (!ici || !(e instanceof DOMException) || e.name !== "NotAllowedError") return; // `error` dit le reste
        if (muet) prevenir("absente");
        else {
          sonRefuse.current = true;
          lancer(true);
        }
      });
    };
    lancer(false);
    // Rendre le son hors d’un vrai appui arrêterait le film dans Safari : on relance, et un refus le remet en muet.
    const oublier = surGeste(() => {
      if (!sonRefuse.current) return;
      sonRefuse.current = false;
      lancer(false);
    });
    return () => {
      ici = false;
      oublier();
      v.pause();
    };
  }, [pause, panne, prevenir]);

  useEffect(() => {
    // Le Capitaine coupe ou rend le son en plein film.
    if (video.current) video.current.muted = coupe || sonRefuse.current;
  }, [coupe]);

  useEffect(() => {
    if (joue || panne || pause) return;
    const t0 = setTimeout(() => setAttente((a) => a || "titre"), TITRE_MS);
    const t1 = setTimeout(() => setAttente("carte"), LENT_MS);
    const t2 = setTimeout(() => prevenir("absente"), BLOQUE_MS);
    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [joue, panne, pause, prevenir]);

  useEffect(() => {
    if (!joue || panne || pause) return;
    baisserFond("film", MUSIQUE_SOUS_FILM);
    return () => baisserFond("film", null);
  }, [joue, panne, pause]);

  return (
    <section className="presentation" data-sol={trouverMiniJeu(id)?.sol ?? (id === "objets" ? "menthe" : "ciel")} aria-label={titre}>
      <div className="tele-image tele-ecran--sol">
        {panne || (attente === "carte" && !joue) ? (
          <div className="tele-ecran">
            <div className="clin">
              <h1 className="clin__nom">{titre}</h1>
              <p className="clin__regle">{resume}</p>
              <Dessin id={id} etat={etat} vue={vue} maintenant={maintenant} />
            </div>
            <Tetes equipe={etat.joueurs} />
          </div>
        ) : attente && !joue && <Annonce variante="carton" titre={titre} equipe={etat.joueurs} />}
        <div ref={cadre} hidden={panne} />
      </div>
      <Passer vote={presentation} className="presentation__passer" />
    </section>
  );
}

/** Qui veut passer : un téléphone à toucher, et un rond par joueur attendu, coché quand il a voté. Au premier vote seulement : avant,
 * il n’apprendrait rien, et le film garde tout son écran. */
function Passer({ vote, className = "" }: { vote: Pick<VoteDePassage, "passes" | "attendus">; className?: string }) {
  if (!vote.passes.length) return null;
  return (
    <p className={`passer-tele ${className}`}>
      <span className="sr-only">Passer{"\u00a0"}: {compteVote(vote)}</span>
      <svg viewBox="0 0 40 60" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="34" height="54" rx="8" />
        <path d="M12 21l8 9-8 9M22 21l8 9-8 9" />
      </svg>
      <span className="passer-tele__ronds" aria-hidden="true">
        {Array.from({ length: vote.attendus }, (_, i) => (i < vote.passes.length ? <i key={`oui-${i}`} className="passer-tele__vote"><Icone nom="coche" /></i> : <i key={i} />))}
      </span>
    </p>
  );
}

/** Rappelle pendant toute la manche d’essai qu’elle est pour de faux. `bord` : le jeu prend tout l’écran, le rappel tient dans son coin, sur deux lignes. */
export function EssaiTele({ vote, bord }: { vote: VoteDePassage | undefined; bord: boolean }) {
  return (
    <div className={bord ? "essai-tele essai-tele--bord" : "essai-tele"}>
      <p role="status"><b>Entraînement</b>{bord ? " " : ", "}ça ne compte pas</p>
      {vote && <Passer vote={vote} />}
    </div>
  );
}
