"use client";

// Les sons du jeu à la télé : fichiers d’outils/son (`bombe_*`, `couche_tension`), rejoués à la cadence de la tension. Muet si le
// Capitaine a coupé le son, ou tant que le navigateur l’interdit. Rien ne dit quand la bombe va sauter : tout suit la tension.
// Deux tables de mixage : `fond` (musique, sirène, Geiger), qui s’efface sous la voix, et `devant` (tic-tac, cœur, explosion).

import { useEffect, useRef } from "react";
import type { VueTeleCaVaSauter } from "@blink/shared";
import { lireManifeste } from "../../lib/manifeste-son";
import { contexteAudio, lireSonCoupe } from "../../lib/son";
import { abonnerFond } from "../../lib/sons";
import { entreDeuxCoeurs, entreDeuxRafales, entreDeuxTics, FIGE_MS, vitesseMusique, type Palier } from "./logique";
import { note } from "./synthese";

type Cle = "bombe_tic" | "bombe_tac" | "bombe_coeur" | "bombe_geiger" | "bombe_sirene" | "bombe_alarme" | "bombe_explosion" | "bombe_souffle" | "couche_tension";
const CLES: readonly Cle[] = ["bombe_tic", "bombe_tac", "bombe_coeur", "bombe_geiger", "bombe_sirene", "bombe_alarme", "bombe_explosion", "bombe_souffle", "couche_tension"];

/** Ce qui reste du fond pendant que la voix parle. */
const SOUS_LA_VOIX = 0.25;
/** Entre deux cris de sirène : elle insiste dans la panique, sans jamais se chevaucher (4,4 s). */
const SIRENE_MS: Record<Palier, number | null> = { calme: null, inquiet: null, alerte: 7000, panique: 4500 };

interface Table {
  c: AudioContext;
  fond: GainNode;
  devant: GainNode;
  jouer: (cle: Cle, vers: "fond" | "devant", x?: { volume?: number; vitesse?: number; boucle?: boolean }) => { source: AudioBufferSourceNode; gain: GainNode } | null;
  /** Tout s’arrête net, sans claquement : le silence d’avant l’explosion. */
  silence: () => void;
  fermer: () => void;
}

/** Ouvre la table et va chercher les fichiers ; un fichier absent se tait. */
function ouvrirTable(c: AudioContext): Table {
  const sortie = c.createGain();
  const fond = c.createGain();
  const devant = c.createGain();
  fond.connect(sortie);
  devant.connect(sortie);
  sortie.connect(c.destination);
  const sons = new Map<Cle, { tampon: AudioBuffer; volume: number }>();
  const enCours = new Set<{ source: AudioBufferSourceNode; gain: GainNode }>();
  void (async () => {
    try {
      const manifeste = lireManifeste(await (await fetch("/son/manifeste.json")).json());
      for (const cle of CLES) {
        const entree = manifeste[cle];
        const rep = entree && (await fetch(`/son/${entree.fichier}`));
        if (entree && rep && rep.ok) sons.set(cle, { tampon: await c.decodeAudioData(await rep.arrayBuffer()), volume: entree.volume ?? 1 });
      }
    } catch {
      // Sans réseau ni fichiers, le jeu se joue en silence.
    }
  })();
  return {
    c, fond, devant,
    jouer: (cle, vers, { volume = 1, vitesse = 1, boucle = false } = {}) => {
      const son = sons.get(cle);
      if (!son || c.state !== "running" || lireSonCoupe()) return null;
      const source = c.createBufferSource();
      const gain = c.createGain();
      source.buffer = son.tampon;
      source.loop = boucle;
      source.playbackRate.value = vitesse;
      gain.gain.value = son.volume * volume;
      source.connect(gain).connect(vers === "fond" ? fond : devant);
      source.start();
      const joue = { source, gain };
      enCours.add(joue);
      source.onended = () => enCours.delete(joue);
      return joue;
    },
    silence: () => {
      for (const { source, gain } of enCours) {
        gain.gain.cancelScheduledValues(c.currentTime);
        gain.gain.setTargetAtTime(0, c.currentTime, 0.01);
        source.stop(c.currentTime + 0.06);
      }
    },
    fermer: () => {
      sortie.gain.setTargetAtTime(0, c.currentTime, 0.25);
      window.setTimeout(() => sortie.disconnect(), 1500);
    },
  };
}

type VueJeu = Extract<VueTeleCaVaSauter, { etape: "jeu" }>;

export function useSonBombe(v: VueJeu, palier: Palier): void {
  const table = useRef<Table | null>(null);
  const vue = useRef({ v, palier });
  useEffect(() => {
    vue.current = { v, palier };
  }, [v, palier]);

  useEffect(() => {
    const c = contexteAudio();
    if (!c) return;
    const t = ouvrirTable(c);
    table.current = t;
    const quitter = abonnerFond((baisse) => t.fond.gain.setTargetAtTime(baisse ? SOUS_LA_VOIX : 1, c.currentTime, baisse ? 0.06 : 0.3));

    // Une horloge courte qui relit la tension : la cadence change en route, sans repartir de zéro à chaque passage.
    let tic = true;
    let [prochainTic, prochainCoeur, prochaineRafale, prochaineSirene] = [0, 0, 0, 0];
    let musique: ReturnType<Table["jouer"]> = null;
    let muet = false;
    const taire = () => {
      if (!musique) return;
      musique.gain.gain.setTargetAtTime(0, c.currentTime, 0.12);
      musique.source.stop(c.currentTime + 0.8);
      musique = null;
    };
    const horloge = window.setInterval(() => {
      const { v: vu, palier: p } = vue.current;
      const m = performance.now();
      // Son coupé par le Capitaine : la sirène ou l’alarme déjà parties s’arrêtent aussi.
      if (lireSonCoupe() !== muet) {
        muet = !muet;
        if (muet) t.silence();
      }
      if (vu.mode !== "tour" || muet) return taire();
      const { tension, combo } = vu;
      if (m >= prochainTic) {
        t.jouer(tic ? "bombe_tic" : "bombe_tac", "devant", { volume: 0.6 + 0.7 * tension, vitesse: 0.94 + 0.3 * tension });
        tic = !tic;
        prochainTic = m + entreDeuxTics(tension);
      }
      const coeur = entreDeuxCoeurs(tension);
      if (coeur !== null && m >= prochainCoeur) {
        t.jouer("bombe_coeur", "devant", { volume: 0.55 + 0.6 * tension, vitesse: 0.95 + 0.2 * tension });
        prochainCoeur = m + coeur;
      }
      const rafale = entreDeuxRafales(tension);
      if (rafale !== null && m >= prochaineRafale) {
        t.jouer("bombe_geiger", "fond", { volume: 0.5 + 0.6 * tension, vitesse: 0.9 + Math.random() * 0.35 });
        prochaineRafale = m + rafale;
      }
      const sirene = SIRENE_MS[p];
      if (sirene !== null && m >= prochaineSirene) {
        t.jouer("bombe_sirene", "fond", { volume: p === "panique" ? 1 : 0.75 });
        prochaineSirene = m + sirene;
      }
      musique ??= t.jouer("couche_tension", "fond", { boucle: true, volume: 0.5, vitesse: vitesseMusique(tension, combo) });
      musique?.source.playbackRate.setTargetAtTime(vitesseMusique(tension, combo), c.currentTime, 0.4);
      musique?.gain.gain.setTargetAtTime(0.16 + 0.26 * tension + 0.02 * Math.min(6, combo), c.currentTime, 0.4);
    }, 20);

    return () => {
      window.clearInterval(horloge);
      quitter();
      taire();
      t.fermer();
      table.current = null;
    };
  }, []);

  // L’entrée en panique : un klaxon, une fois.
  const avant = useRef(palier);
  useEffect(() => {
    if (palier === "panique" && avant.current !== "panique" && vue.current.v.mode === "tour") table.current?.jouer("bombe_alarme", "devant");
    avant.current = palier;
  }, [palier]);

  // Un fait déjà là quand l’écran s’ouvre (télé rechargée) ne se rejoue pas.
  const { fait, combo, souffle } = v;
  const entendu = useRef(fait?.n ?? null);
  // Hors de l’effet : une nouvelle vue pendant l’image figée ne doit pas annuler l’explosion.
  const explosion = useRef(0);
  useEffect(() => () => window.clearTimeout(explosion.current), []);
  useEffect(() => {
    if (!fait || fait.n === entendu.current) return;
    entendu.current = fait.n;
    const t = table.current;
    if (!t || t.c.state !== "running" || lireSonCoupe()) return;
    if (fait.type === "boum") {
      // Le silence d’abord, net, le temps de l’image figée ; puis l’explosion.
      t.silence();
      explosion.current = window.setTimeout(() => {
        if (!lireSonCoupe()) t.jouer("bombe_explosion", "devant");
      }, FIGE_MS);
    }
    if (fait.type === "refus") note(t.c, t.devant, "triangle", 230, 170, 0.18, 0.3);
    if (fait.type === "valide") {
      // Chaque mot du combo monte d’un ton.
      const f = 520 * 2 ** (Math.min(8, combo) / 6);
      note(t.c, t.devant, "triangle", f, f * 1.7, 0.16, 0.3);
      if (fait.inExtremis) note(t.c, t.devant, "sine", 980, 330, 0.5, 0.18, 0.16);
    }
  }, [fait, combo]);

  const souffleN = souffle?.n ?? null;
  const souffleEntendu = useRef(souffleN);
  useEffect(() => {
    if (souffleN === null || souffleN === souffleEntendu.current) return;
    souffleEntendu.current = souffleN;
    table.current?.jouer("bombe_souffle", "devant", { vitesse: 0.9 + Math.random() * 0.25 });
  }, [souffleN]);
}
