"use client";

// Film de présentation (/presentations/<id>.mp4), par-dessus tout l’écran de jeu, et bandeau de l’entraînement. Le film a sa
// propre voix ; la musique s’efface dessous. Fichier absent ou illisible : une carte avec le titre, le résumé et un dessin,
// que le serveur laisse le temps de lire. L’état n’a plus de présentation : l’écran se démonte, le film s’arrête net.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { EtatPublic, IdObjet, PresentationPublique, VoteDePassage } from "@blink/shared";
import { Blink, IconeObjet, Mira } from "../da";
import { compteVote, positionDuFilm } from "../lib/presentation";
import { abonnerSon, lireSonCoupe } from "../lib/son";
import { baisserFond } from "../lib/sons";
import { trouverMiniJeu } from "../mini-jeux";
import "../styles/presentation.css";

/** Part de son volume que la musique garde sous le film, qui a la sienne. */
const MUSIQUE_SOUS_FILM = 0.1;
/** Le film tarde : la carte prend sa place en attendant. */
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
  if (mod && vue !== null && vue !== undefined) return <div className="clin__cadre"><mod.Tele vue={vue} etat={etat} maintenant={maintenant} envoyer={() => undefined} /></div>;
  if (id === "objets") return <div className="presentation__objets">{OBJETS_DE_DEPART.map((o) => <IconeObjet key={o} id={o} taille={200} />)}</div>;
  return <div className="presentation__dessin">{id === "intro" ? <Blink largeur={560} /> : <Mira taille={480} />}</div>;
}

export function PresentationTele({ presentation, etat, vue, maintenant, surFin }: PropsPresentationTele) {
  const { id, titre, resume, finA } = presentation;
  const video = useRef<HTMLVideoElement>(null);
  const ditFini = useRef(false);
  /** Le navigateur a refusé le son : il viendra au premier appui sur la télé. */
  const sonRefuse = useRef(false);
  const [joue, setJoue] = useState(false);
  const [panne, setPanne] = useState(false);
  const [lent, setLent] = useState(false);
  const coupe = useSyncExternalStore(abonnerSon, lireSonCoupe, () => true);
  const pause = Boolean(etat.pause);

  const prevenir = useCallback((fin: "finie" | "absente") => {
    if (ditFini.current) return;
    ditFini.current = true;
    if (fin === "absente") setPanne(true);
    surFin?.(id, fin);
  }, [id, surFin]);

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
    const parler = () => {
      sonRefuse.current = false;
      v.muted = lireSonCoupe();
    };
    window.addEventListener("pointerdown", parler);
    window.addEventListener("keydown", parler);
    return () => {
      ici = false;
      window.removeEventListener("pointerdown", parler);
      window.removeEventListener("keydown", parler);
      v.pause();
    };
  }, [pause, panne, prevenir]);

  useEffect(() => {
    // Le Capitaine coupe ou rend le son en plein film.
    if (video.current) video.current.muted = coupe || sonRefuse.current;
  }, [coupe]);

  useEffect(() => {
    if (joue || panne || pause) return;
    const t1 = setTimeout(() => setLent(true), LENT_MS);
    const t2 = setTimeout(() => prevenir("absente"), BLOQUE_MS);
    return () => {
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
    <section className="presentation tele-ecran--releve" aria-label={titre}>
      {(panne || (lent && !joue)) && (
        <div className="tele-ecran">
          <div className="clin">
            <div>
              <h1 className="clin__nom">{titre}</h1>
              <p className="clin__regle">{resume}</p>
            </div>
            <Dessin id={id} etat={etat} vue={vue} maintenant={maintenant} />
          </div>
        </div>
      )}
      {!panne && (
        <video
          ref={video}
          className={joue ? "presentation__film presentation__film--visible" : "presentation__film"}
          src={`/presentations/${encodeURIComponent(id)}.mp4`}
          aria-label={resume}
          playsInline
          preload="auto"
          onLoadedMetadata={(e) => {
            const position = positionDuFilm({ dureeS: e.currentTarget.duration, finA, maintenant: maintenant() });
            if (position > 0) e.currentTarget.currentTime = position;
          }}
          onPlaying={() => setJoue(true)}
          onEnded={() => prevenir("finie")}
          onError={() => prevenir("absente")}
        />
      )}
      <p className="presentation__passer">Passer{"\u00a0"}: {compteVote(presentation)}</p>
    </section>
  );
}

/** Rappelle pendant toute la manche d’essai qu’elle est pour de faux. `bord` : le jeu prend tout l’écran, le bandeau se range dans la marge du haut. */
export function EssaiTele({ vote, bord }: { vote: VoteDePassage | undefined; bord: boolean }) {
  return (
    <div className={bord ? "essai-tele essai-tele--bord" : "essai-tele"}>
      <p role="status"><b>Entraînement</b>, ça ne compte pas</p>
      {vote && <p>Passer{"\u00a0"}: {compteVote(vote)}</p>}
    </div>
  );
}
