"use client";

// Le métronome de la bombe à la télé, et tout ce qu’il fait entendre. Il relit la tension 50 fois par seconde et donne la cadence :
// tic-tac, bip, cœur, métal, cordes, alarme, pannes, pas de la bête. `surPouls` prévient l’image, qui bat et se déchire sur le même coup, même
// sans son. Fichiers d’outils/son (`bombe_*`, `couche_tension`) ; le fond qui monte sans fin est joué en direct (peur.ts), comme la bête (bruits.ts).
// Aucune voix (Rocma, 28/12/2026). Rien ne dit quand la bombe va sauter : tout suit la tension.

import { useEffect, useRef } from "react";
import type { VueTeleCaVaSauter } from "@blink/shared";
import { adresseSon, decoderSon, reglerBoucle } from "../../lib/fichier-son";
import { lireManifeste } from "../../lib/manifeste-son";
import { contexteAudio, lireSonCoupe } from "../../lib/son";
import { abonnerFond } from "../../lib/sons";
import { creerBruits, creerLimite, creerPlafond, type Bruits } from "./bruits";
import { creerMur, exploser } from "./fracas";
import { cassures, DEPARTS_S, entreDeuxAlarmes, entreDeuxBips, entreDeuxCoeurs, entreDeuxCordes, entreDeuxGrognements, entreDeuxMetaux, entreDeuxPannes, entreDeuxPas, entreDeuxRafales, entreDeuxTics, FEINTE_MS, FIGE_MS, folieDe, FORCE_EXPLOSION, forceDuSon, MUE_MS, puissance, salves, SEUILS, SONS_MUE, tirerFeinte, vitesseMusique } from "./logique";
import { creerPeur, type Peur } from "./peur";
import { note } from "./synthese";

const CLES = [
  "bombe_tic", "bombe_tac", "bombe_bip", "bombe_coeur", "bombe_geiger", "bombe_sirene", "bombe_alarme", "bombe_coup", "bombe_corne", "bombe_coupure",
  "bombe_cordes_1", "bombe_cordes_2", "bombe_cordes_3", "bombe_metal_1", "bombe_metal_2", "bombe_metal_3", "bombe_fissure_1", "bombe_fissure_2", "bombe_fissure_3",
  "bombe_arc_1", "bombe_arc_2", "bombe_arc_3", "bombe_explosion", "bombe_acouphene", "bombe_souffle", "couche_tension",
] as const;
type Cle = (typeof CLES)[number];

/** Ce qui reste du fond si une voix du jeu parle par-dessus. */
const SOUS_LA_VOIX = 0.25;
/** La sirène dure 4,4 s : dans la panique, elle ne s’arrête plus. */
const SIRENE_MS = { alerte: 7000, panique: 4300 };
/** Ce qui reste du son juste avant chaque nouvelle salve de l’explosion. */
const CREUX = 0.04;
/** Après l’explosion, les oreilles sifflent. */
const ACOUPHENE_MS = 900;

/** Ce que l’image doit suivre : un battement de cœur, une panne, le courant qui lâche, un pas ou un grognement de la bête, la fausse fin, la bombe qui change de mains, le coup de vent d’un éliminé. */
export type Pouls = "coeur" | "panne" | "coupure" | "pas" | "grogne" | "feinte" | "passage" | "vent";

interface Table {
  c: AudioContext;
  fond: GainNode;
  devant: GainNode;
  /** Après la compression : c’est lui qui monte avec la tension. */
  force: GainNode;
  peur: Peur;
  bruits: Bruits;
  jouer: (cle: Cle, vers: "fond" | "devant" | "boum", x?: { volume?: number; vitesse?: number; boucle?: boolean; dans?: number }) => { source: AudioBufferSourceNode; gain: GainNode } | null;
  /** Tout s’arrête net, sans claquement : le silence d’avant l’explosion. Avec une durée (s), rien d’autre ne passe d’ici là. */
  silence: (duree?: number) => void;
  /** L’explosion a sa propre sortie, au volume maximum, saturée : c’est le son le plus fort de la partie. La violence la rend plus longue, pas plus forte ; l’essai seul la retient. */
  exploser: (violence: number, essai: boolean) => void;
  fermer: () => void;
}

/** Ouvre la table et va chercher les fichiers ; un fichier absent se tait. */
function ouvrirTable(c: AudioContext): Table {
  // Tout se superpose dans la panique : la sortie se tasse au lieu de saturer. Tassée, elle ne monterait plus ; la force, derrière,
  // suit donc la tension.
  const sortie = c.createDynamicsCompressor();
  sortie.threshold.value = -15;
  sortie.knee.value = 10;
  sortie.ratio.value = 7;
  sortie.attack.value = 0.004;
  sortie.release.value = 0.16;
  const fond = c.createGain();
  const devant = c.createGain();
  const force = c.createGain();
  force.gain.value = forceDuSon(0);
  fond.connect(sortie);
  devant.connect(sortie);
  const porte = c.createGain();
  const plafond = creerPlafond(c);
  sortie.connect(force).connect(porte).connect(creerLimite(c, plafond));
  const boum = c.createGain();
  const mur = creerMur(c);
  boum.connect(mur.entree);
  const peur = creerPeur(c, fond);
  const bruits = creerBruits(c, devant);
  const sons = new Map<Cle, { tampon: AudioBuffer; volume: number; dureeS?: number }>();
  const enCours = new Set<{ source: AudioBufferSourceNode; gain: GainNode }>();
  void (async () => {
    try {
      const manifeste = lireManifeste(await (await fetch("/son/manifeste.json")).json());
      await Promise.all(CLES.map(async (cle) => {
        const entree = manifeste[cle];
        const tampon = entree && (await decoderSon(c, adresseSon(entree.fichier)));
        if (tampon) sons.set(cle, { tampon, volume: entree.volume ?? 1, dureeS: entree.dureeS });
      }));
    } catch {
      // Sans réseau ni fichiers, il reste le fond joué en direct.
    }
  })();
  const jouer: Table["jouer"] = (cle, vers, { volume = 1, vitesse = 1, boucle = false, dans = 0 } = {}) => {
    const son = sons.get(cle);
    if (!son || c.state !== "running" || lireSonCoupe()) return null;
    const source = c.createBufferSource();
    const gain = c.createGain();
    source.buffer = son.tampon;
    const depart = boucle ? reglerBoucle(source, son.dureeS) : 0;
    source.playbackRate.value = vitesse;
    gain.gain.value = son.volume * volume;
    source.connect(gain).connect({ fond, devant, boum }[vers]);
    source.start(c.currentTime + dans, depart);
    const joue = { source, gain };
    enCours.add(joue);
    source.onended = () => enCours.delete(joue);
    return joue;
  };
  return {
    c, fond, devant, force, peur, bruits, jouer,
    exploser: (violence, essai) => {
      const plein = essai ? 0.35 : 1;
      const vitesse = 1.08 - 0.22 * violence;
      boum.gain.cancelScheduledValues(c.currentTime);
      boum.gain.setValueAtTime(plein, c.currentTime);
      // Quatre fois le même bruit, presque ensemble, chacun à sa hauteur : pareils, ils se creuseraient au lieu de s’ajouter.
      DEPARTS_S.forEach((dans, i) => jouer("bombe_explosion", "boum", { dans, volume: i ? 0.9 : 1.3, vitesse: vitesse * ([1, 0.84, 1.17, 0.7][i] ?? 1) }));
      // Puis il recommence. La sortie est déjà au maximum : sans un court creux avant, on n’entendrait pas le coup suivant.
      salves(violence).forEach((dans, i) => {
        jouer("bombe_explosion", "boum", { dans, volume: 1.2, vitesse: vitesse * (1 - 0.06 * i) });
        boum.gain.setTargetAtTime(plein * CREUX, c.currentTime + dans - 0.07, 0.012);
        boum.gain.setValueAtTime(plein, c.currentTime + dans);
      });
      exploser(c, boum, violence);
    },
    silence: (duree = 0) => {
      porte.gain.cancelScheduledValues(c.currentTime);
      porte.gain.setTargetAtTime(duree ? 0 : 1, c.currentTime, 0.008);
      if (duree) porte.gain.setValueAtTime(1, c.currentTime + duree);
      boum.gain.setTargetAtTime(0, c.currentTime, 0.02);
      peur.taire(0.03);
      bruits.taire();
      for (const { source, gain } of enCours) {
        gain.gain.cancelScheduledValues(c.currentTime);
        gain.gain.setTargetAtTime(0, c.currentTime, 0.01);
        source.stop(c.currentTime + 0.06);
      }
    },
    fermer: () => {
      peur.fermer();
      // L’explosion dure plus longtemps que son écran : elle s’éteint doucement sous les résultats, ou à la pause.
      for (const g of [force, boum]) {
        const volume = g.gain.value;
        g.gain.cancelScheduledValues(c.currentTime);
        g.gain.setValueAtTime(volume, c.currentTime);
        g.gain.setTargetAtTime(0, c.currentTime, g === boum ? 0.5 : 0.25);
      }
      window.setTimeout(() => {
        bruits.taire();
        for (const { source } of enCours) source.stop();
        porte.disconnect();
        plafond.disconnect();
        mur.sortie.disconnect();
      }, 3000);
    },
  };
}

type VueJeu = Extract<VueTeleCaVaSauter, { etape: "jeu" }>;
const auHasard = (n: number): number => 1 + Math.floor(Math.random() * n);

export function useSonBombe(v: VueJeu, surPouls: (quoi: Pouls, folie: number) => void): void {
  const table = useRef<Table | null>(null);
  /** Quand la bombe a changé de mains pour la dernière fois : la fausse fin attend que l’image soit posée. */
  const passeeA = useRef(0);
  const vue = useRef(v);
  const prevenir = useRef(surPouls);
  useEffect(() => {
    vue.current = v;
    prevenir.current = surPouls;
  }, [v, surPouls]);

  useEffect(() => {
    const c = contexteAudio();
    const t = c && ouvrirTable(c);
    table.current = t;
    const quitter = c && t && abonnerFond((baisse) => t.fond.gain.setTargetAtTime(baisse ? SOUS_LA_VOIX : 1, c.currentTime, baisse ? 0.06 : 0.3));

    // Une horloge courte qui relit la tension : la cadence change en route, sans repartir de zéro à chaque passage.
    const prochain = { tic: 0, bip: 0, coeur: 0, metal: 0, rafale: 0, sirene: 0, alarme: 0, cordes: 0, panne: 0, pas: 0, grogne: 0 };
    let tic = true;
    let avant = 0;
    let musique: ReturnType<Table["jouer"]> = null;
    let muet = false;
    let cote = 1;
    /** La fausse fin de cette bombe, et jusqu’à quand elle dure. */
    let feinte: number | null = null;
    let feinteJusqua = 0;
    /** Les bruits de la mue encore à venir. */
    let mue: { cle: Cle; volume: number; vitesse: number; quand: number }[] = [];
    const taire = () => {
      t?.peur.taire(0.5);
      if (!musique || !c) return;
      musique.gain.gain.setTargetAtTime(0, c.currentTime, 0.12);
      musique.source.stop(c.currentTime + 0.8);
      musique = null;
    };
    const horloge = window.setInterval(() => {
      const { mode, tension, combo, frappe, lettres } = vue.current;
      // Ses lettres sont dans son mot : la bombe peut passer d’un instant à l’autre. Une secousse par-dessus ferait trop d’éclairs.
      const cherche = !frappe.includes(lettres);
      const m = performance.now();
      // Son coupé par le Capitaine : la sirène ou l’alarme déjà parties s’arrêtent aussi.
      if (lireSonCoupe() !== muet) {
        muet = !muet;
        if (muet) {
          t?.silence();
          musique = null;
        }
      }
      if (mode !== "tour") {
        avant = 0;
        feinteJusqua = 0;
        mue = [];
        return taire();
      }
      const folie = folieDe(tension);
      const jouer: Table["jouer"] = (...x) => t?.jouer(...x) ?? null;
      const entendre = !muet && c?.state === "running";
      if (feinteJusqua) {
        if (m < feinteJusqua) return;
        // Les mâchoires claquent, et tout repart d’un coup.
        feinteJusqua = 0;
        for (const quoi of Object.keys(prochain) as (keyof typeof prochain)[]) prochain[quoi] = 0;
        prochain.grogne = m + 900;
        if (entendre) {
          t?.bruits.croquer();
          t?.bruits.grogner(1);
        }
        jouer("bombe_coup", "devant", { volume: 1.1, vitesse: 0.9 });
        jouer("bombe_cordes_3", "devant", { volume: 1.2, vitesse: 1.1 });
      } else if (feinte !== null && folie >= feinte && cherche && m - passeeA.current > 900) {
        feinte = null;
        feinteJusqua = m + FEINTE_MS;
        avant = tension;
        t?.silence(FEINTE_MS / 1000 - 0.03);
        musique = null;
        return prevenir.current("feinte", folie);
      }
      /** Vrai quand c’est l’heure ; prévoit la suivante. */
      const cEst = (quoi: keyof typeof prochain, ms: number | null): boolean => {
        if (ms === null) return false;
        // La cadence s’est accélérée pendant l’attente : on n’attend pas la fin de l’ancienne.
        prochain[quoi] = Math.min(prochain[quoi], m + ms);
        if (m < prochain[quoi]) return false;
        prochain[quoi] = m + ms;
        return true;
      };

      // Ce qui n’arrive qu’une fois : la bombe se fend, le courant lâche.
      const [vues, dues] = [cassures(avant), cassures(tension)];
      if (dues > vues) jouer(`bombe_fissure_${1 + (dues % 3)}` as Cle, "devant", { volume: 0.7 + 0.12 * dues, vitesse: 1.1 - 0.06 * dues });
      // Elle devient une ogive : chaque bruit sur son geste, et la sirène attend qu’elle soit entière. Une vue déjà chaude à
      // l’ouverture (télé rechargée) ne se change pas à l’écran : pas de bruit non plus.
      if (avant > 0 && avant < SEUILS.alerte && tension >= SEUILS.alerte) {
        mue = SONS_MUE.map((s) => ({ ...s, quand: m + s.a * MUE_MS }));
        prochain.sirene = m + MUE_MS;
      }
      while (mue[0] && m >= mue[0].quand) {
        const { cle, volume, vitesse } = mue.shift()!;
        jouer(cle, "devant", { volume, vitesse });
      }
      if (avant < SEUILS.panique && tension >= SEUILS.panique) {
        jouer("bombe_coupure", "devant");
        jouer("bombe_corne", "devant");
        prochain.alarme = m + 900;
        feinte = tirerFeinte(Math.random);
        prevenir.current("coupure", 0);
      }
      avant = tension;

      if (cEst("tic", entreDeuxTics(tension))) {
        jouer(tic ? "bombe_tic" : "bombe_tac", "devant", { volume: 0.6 + 0.7 * tension, vitesse: 0.94 + 0.3 * tension });
        tic = !tic;
      }
      if (cEst("bip", entreDeuxBips(tension))) jouer("bombe_bip", "devant", { volume: 0.35 + 0.65 * tension, vitesse: 0.86 + 0.3 * tension + 0.24 * folie });
      if (cEst("coeur", entreDeuxCoeurs(tension))) {
        jouer("bombe_coeur", "devant", { volume: 0.55 + 0.7 * tension + 0.3 * folie, vitesse: 0.92 + 0.22 * tension });
        prevenir.current("coeur", folie);
      }
      if (cEst("metal", entreDeuxMetaux(tension))) jouer(`bombe_metal_${auHasard(3)}` as Cle, "fond", { volume: 0.35 + 0.75 * tension, vitesse: 0.72 + Math.random() * 0.4 });
      if (cEst("rafale", entreDeuxRafales(tension))) jouer("bombe_geiger", "fond", { volume: 0.5 + 0.6 * tension, vitesse: 0.9 + Math.random() * 0.35 });
      if (cEst("sirene", tension < SEUILS.alerte ? null : folie > 0 ? SIRENE_MS.panique : SIRENE_MS.alerte)) jouer("bombe_sirene", "fond", { volume: 0.55 + 0.3 * tension + 0.35 * folie, vitesse: 1 + 0.18 * folie });
      if (cEst("alarme", entreDeuxAlarmes(tension))) jouer("bombe_alarme", "devant", { volume: 0.6 + 0.5 * folie, vitesse: 0.94 + 0.22 * folie });
      if (cEst("cordes", entreDeuxCordes(tension))) jouer(`bombe_cordes_${Math.min(3, 1 + Math.floor(folie * 3))}` as Cle, "devant", { volume: 0.5 + 0.7 * folie, vitesse: 0.97 + 0.12 * folie });
      if (cEst("panne", entreDeuxPannes(tension))) {
        jouer(`bombe_arc_${auHasard(3)}` as Cle, "devant", { volume: 0.5 + 0.6 * folie, vitesse: 0.9 + Math.random() * 0.3 });
        if (cherche) prevenir.current("panne", folie);
      }

      if (cEst("pas", entreDeuxPas(tension))) {
        cote = -cote;
        if (entendre) t?.bruits.pas(0.7 * tension + 0.3 * folie, cote);
        if (cherche) prevenir.current("pas", folie);
      }
      if (cEst("grogne", entreDeuxGrognements(tension))) {
        if (entendre) t?.bruits.grogner(folie);
        prevenir.current("grogne", folie);
      }

      if (!c || !t || !entendre) return;
      t.peur.regler(tension);
      t.force.gain.setTargetAtTime(forceDuSon(tension), c.currentTime, 0.2);
      musique ??= jouer("couche_tension", "fond", { boucle: true, volume: 0.5, vitesse: vitesseMusique(tension, combo) });
      musique?.source.playbackRate.setTargetAtTime(vitesseMusique(tension, combo), c.currentTime, 0.4);
      musique?.gain.gain.setTargetAtTime(0.16 + 0.28 * tension + 0.02 * Math.min(6, combo), c.currentTime, 0.4);
    }, 20);

    return () => {
      window.clearInterval(horloge);
      quitter?.();
      taire();
      t?.fermer();
      table.current = null;
    };
  }, []);

  // La bombe change de mains : plus elle est chaude, plus elle retombe lourd. Le duel s’annonce à la corne.
  const { tour, mode, duel, tension } = v;
  const recu = useRef(tour);
  useEffect(() => {
    if (tour === recu.current) return;
    recu.current = tour;
    passeeA.current = performance.now();
    prevenir.current("passage", folieDe(tension));
    if (mode === "depart" && duel) table.current?.jouer("bombe_corne", "devant");
    if (mode === "tour" && tension >= SEUILS.alerte) table.current?.jouer("bombe_coup", "devant", { volume: 0.45 + 0.55 * tension, vitesse: 1.12 - 0.2 * tension });
  }, [tour, mode, duel, tension]);

  // Un fait déjà là quand l’écran s’ouvre (télé rechargée) ne se rejoue pas.
  const { fait, combo, souffle } = v;
  const violence = puissance(tension, v.joueurs.filter((j) => j.place !== null).length, v.joueurs.length, v.entrainement);
  const entendu = useRef(fait?.n ?? null);
  // Hors de l’effet : une nouvelle vue pendant l’image figée ne doit pas annuler l’explosion.
  const explosion = useRef<number[]>([]);
  useEffect(() => () => explosion.current.forEach((id) => window.clearTimeout(id)), []);
  useEffect(() => {
    if (!fait || fait.n === entendu.current) return;
    entendu.current = fait.n;
    const t = table.current;
    if (!t || t.c.state !== "running" || lireSonCoupe()) return;
    if (fait.type === "boum") {
      // Le silence d’abord, net, le temps de l’image figée ; puis l’explosion.
      t.silence();
      t.force.gain.cancelScheduledValues(t.c.currentTime);
      t.force.gain.setTargetAtTime(FORCE_EXPLOSION, t.c.currentTime + FIGE_MS / 2000, 0.02);
      const dans = (ms: number, faire: () => void) => window.setTimeout(() => !lireSonCoupe() && faire(), ms);
      explosion.current = [
        dans(FIGE_MS, () => t.exploser(violence, v.entrainement)),
        dans(FIGE_MS + ACOUPHENE_MS, () => t.jouer("bombe_acouphene", "devant")),
      ];
    }
    if (fait.type === "refus") note(t.c, t.devant, "triangle", 230, 170, 0.18, 0.3);
    if (fait.type === "valide") {
      // Chaque mot du combo monte d’un ton.
      const f = 520 * 2 ** (Math.min(8, combo) / 6);
      note(t.c, t.devant, "triangle", f, f * 1.7, 0.16, 0.3);
      if (fait.inExtremis) note(t.c, t.devant, "sine", 980, 330, 0.5, 0.18, 0.16);
    }
  }, [fait, combo, violence, v.entrainement]);

  const souffleN = souffle?.n ?? null;
  const souffleEntendu = useRef(souffleN);
  useEffect(() => {
    if (souffleN === null || souffleN === souffleEntendu.current) return;
    souffleEntendu.current = souffleN;
    table.current?.jouer("bombe_souffle", "devant", { vitesse: 0.9 + Math.random() * 0.25 });
    if (mode !== "boum") prevenir.current("vent", 0);
  }, [souffleN, mode]);
}
