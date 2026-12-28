"use client";

// Fait parler la télé : relie ce que l’on voit à la voix off (lib/voix.ts). Trois sources :
// - les événements du plateau, dits quand Godot commence à les montrer (message `joue` du pont), pas quand ils arrivent ;
//   sans plateau 3D, la page les montre dès leur arrivée, et les dit au même moment ;
// - les changements d’écran : mini-jeu, entraînement, résultats, Station, fin de partie ;
// - les vues du mini-jeu en cours, par la fonction `voix` de son entrée au registre, pour les deux rendus (page et plateau 3D).

import { useCallback, useEffect, useRef } from "react";
import { VOIX, type EtatPublic, type Evenement } from "@blink/shared";
import { couperVoix, direVoix, prechargerVoix } from "../lib/voix";
import { creerSuiviMiniJeu, suivreVoix, SUIVI_VOIX, voixAPrecharger, voixDeLEvenement, type SuiviMiniJeu } from "../lib/voix-regles";
import { trouverMiniJeu } from "../mini-jeux";

export interface PropsVoixTele {
  etat: EtatPublic;
  /** Écran affiché, une fois les paupières rouvertes. */
  ecran: string;
  evenements: readonly Evenement[];
  abonnerEvenements: (cb: (lot: Evenement[]) => void) => () => void;
  plateauPret: boolean;
  /** Le plateau 3D ne viendra pas : personne ne dira quand un événement se joue. */
  sansPlateau: boolean;
  finEn3D: boolean;
  /** Dernière vue du mini-jeu en cours, `null` avant la première. */
  vue: unknown;
}

/** Rend `surJoue`, à donner au plateau : il l’appelle avec les événements qu’il commence à montrer. */
export function useVoixTele({ etat, ecran, evenements, abonnerEvenements, plateauPret, sansPlateau, finEn3D, vue }: PropsVoixTele): (ids: string[]) => void {
  /** Ce qui reste à dire, par événement. */
  const aDire = useRef(new Map<string, string[]>());
  const recus = useRef(new Set<string>());
  const refSansPlateau = useRef(sansPlateau);
  const enAttente = useRef(evenements);

  const surJoue = useCallback((ids: string[]) => {
    for (const id of ids) {
      aDire.current.get(id)?.forEach((r) => direVoix(r));
      aDire.current.delete(id);
    }
  }, []);

  useEffect(() => {
    refSansPlateau.current = sansPlateau;
  }, [sansPlateau]);

  useEffect(() => {
    const recevoir = (lot: readonly Evenement[]) => {
      for (const e of lot) {
        const repliques = recus.current.has(e.id) ? [] : voixDeLEvenement(e);
        if (repliques.length === 0) continue;
        recus.current.add(e.id);
        aDire.current.set(e.id, repliques);
        if (refSansPlateau.current) surJoue([e.id]);
      }
    };
    recevoir(enAttente.current);
    return abonnerEvenements(recevoir);
  }, [abonnerEvenements, surJoue]);

  // ---------- Changements d’écran ----------
  const suivi = useRef(SUIVI_VOIX);
  const { id = null, numero = 0, sousPhase = null } = etat.miniJeu ?? {};
  const presentation = Boolean(etat.presentation);
  const regarde = etat.etape === "station" ? (etat.station?.regarde ?? null) : null;
  const souvenirs = Boolean(etat.souvenirs);
  const minuteurs = useRef<{ ecran: string; ids: ReturnType<typeof setTimeout>[] }>({ ecran, ids: [] });
  useEffect(() => {
    if (minuteurs.current.ecran !== ecran) {
      minuteurs.current.ids.forEach(clearTimeout);
      minuteurs.current = { ecran, ids: [] };
    }
    const pas = suivreVoix(suivi.current, { ecran, miniJeu: id && sousPhase ? { id, numero, sousPhase } : null, presentation, regarde, souvenirs, finEn3D });
    suivi.current = pas.suivi;
    for (const { id: replique, dansMs = 0, urgente } of pas.repliques) {
      if (dansMs === 0) direVoix(replique, { urgente });
      else minuteurs.current.ids.push(setTimeout(() => direVoix(replique, { urgente }), dansMs));
    }
  }, [ecran, id, numero, sousPhase, presentation, regarde, souvenirs, finEn3D]);
  useEffect(() => () => minuteurs.current.ids.forEach(clearTimeout), []);

  // ---------- Le mini-jeu en cours ----------
  const jeu = useRef<SuiviMiniJeu | null>(null);
  const pause = Boolean(etat.pause);
  useEffect(() => {
    const suiviJeu = creerSuiviMiniJeu({
      dire: ({ id: replique, urgente }) => direVoix(replique, { urgente }),
      apres: (ms, faire) => {
        const t = setTimeout(faire, ms);
        return () => clearTimeout(t);
      },
    });
    jeu.current = suiviJeu;
    return () => suiviJeu.arreter();
  }, []);
  useEffect(() => {
    jeu.current?.suivre(ecran === "mini_jeu" && id && sousPhase ? { id, numero, sousPhase, vue, voix: trouverMiniJeu(id)?.voix, silence: pause || presentation } : null);
  }, [ecran, id, numero, sousPhase, vue, pause, presentation]);

  // L’étal est refermé : on ne finit pas de décrire un objet qu’on ne voit plus.
  const aLaStation = etat.etape === "station";
  useEffect(() => {
    if (aLaStation) return () => couperVoix("objet.");
  }, [aLaStation]);

  // En pause, et pendant un film qui a sa propre voix : silence.
  useEffect(() => {
    if (pause || presentation) couperVoix();
  }, [pause, presentation]);
  useEffect(() => () => couperVoix(), []);

  // Une fois le plateau chargé, les répliques attendues arrivent une par une ; celle du mini-jeu qui vient passe devant.
  useEffect(() => {
    if (plateauPret || id) return prechargerVoix(voixAPrecharger(Object.keys(VOIX), id));
  }, [plateauPret, id]);

  return surJoue;
}
