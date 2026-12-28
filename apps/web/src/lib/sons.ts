"use client";

// Sons de la page télé hors plateau (lobby, transitions, mini-jeux, podium).
// Le plateau Godot joue ses propres sons. Ici : les fichiers du manifeste (`/son/manifeste.json`,
// généré par outils/son) quand il existe, sinon les petits sons synthétisés de `son.ts`.
// Le module fonctionne donc sans manifeste, puis avec, sans rien changer aux appelants.

import { lireManifeste, type Manifeste } from "./manifeste-son";
import { contexteAudio, jouer as jouerSynthese, lireSonCoupe, type Effet } from "./son";

export type NomSon =
  | "rejoindre"
  | "transition"
  | "mini_jeu_intro"
  | "mini_jeu_fin"
  | "compteur_tic"
  | "victoire_manche"
  | "podium_fanfare"
  | "piece_gain"
  | "blink_apparait"
  | "blink_filant"
  | "pret";

/** Son de repli (synthèse) quand le fichier du manifeste manque. */
const REPLI: Record<NomSon, Effet> = {
  rejoindre: "arrivee",
  transition: "paupieres",
  mini_jeu_intro: "clin",
  mini_jeu_fin: "clin",
  compteur_tic: "tic",
  victoire_manche: "fanfare",
  podium_fanfare: "fanfare",
  piece_gain: "piece_gain",
  blink_apparait: "clin",
  blink_filant: "fanfare",
  pret: "clin",
};

let manifeste: Manifeste = {};
let chargement: Promise<void> | null = null;
const tampons = new Map<string, AudioBuffer>();
const boucles = new Map<string, { source: AudioBufferSourceNode; gain: GainNode }>();
/** Boucles demandées et pas encore arrêtées : le navigateur peut n’autoriser le son que bien après la demande. */
const voulues = new Set<string>();
const contexte = contexteAudio;

/** Charge le manifeste (une fois). Absent ou invalide : manifeste vide, repli sur la synthèse. */
export function chargerSons(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  chargement ??= fetch("/son/manifeste.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : null))
    .then((json) => {
      manifeste = lireManifeste(json);
    })
    .catch(() => {
      manifeste = {};
    });
  return chargement;
}

async function tampon(cle: string): Promise<AudioBuffer | null> {
  const dejaLa = tampons.get(cle);
  if (dejaLa) return dejaLa;
  const entree = manifeste[cle];
  const c = contexte();
  if (!entree || !c) return null;
  try {
    const rep = await fetch(`/son/${entree.fichier}`);
    if (!rep.ok) return null;
    const buf = await c.decodeAudioData(await rep.arrayBuffer());
    tampons.set(cle, buf);
    return buf;
  } catch {
    return null;
  }
}

/** Joue un son : fichier du manifeste s’il est prêt, sinon synthèse de repli. */
export function jouerSon(nom: NomSon): void {
  if (lireSonCoupe()) return;
  void chargerSons();
  const c = contexte();
  const pret = tampons.get(nom);
  if (c && c.state === "running" && pret) {
    const source = c.createBufferSource();
    const gain = c.createGain();
    gain.gain.value = manifeste[nom]?.volume ?? 1;
    source.buffer = pret;
    source.connect(gain).connect(c.destination);
    source.start();
    baisserMusique(c, manifeste[nom]?.baisseDb ?? 0, pret.duration);
    return;
  }
  // Pas encore décodé : on lance le chargement pour la prochaine fois, et on joue le repli maintenant.
  if (manifeste[nom]) void tampon(nom);
  jouerSynthese(REPLI[nom]);
}

/** La musique s’efface sous un son important, puis remonte : la même règle que sur le plateau (`baisse_db` du manifeste). */
function baisserMusique(c: AudioContext, db: number, dureeS: number): void {
  if (db <= 0) return;
  const t = c.currentTime;
  for (const [cle, { gain }] of boucles) {
    const plein = volumeBoucle(cle);
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(plein * 10 ** (-db / 20), t, 0.05);
    gain.gain.setTargetAtTime(plein, t + dureeS, 0.25);
  }
}

/** Ce qui parle par-dessus la musique (« voix », « film »), et la part de volume qu’il lui laisse. */
const fonds = new Map<string, number>();
const abonnesFond = new Set<(baisse: boolean) => void>();

const volumeBoucle = (cle: string): number => (manifeste[cle]?.volume ?? 1) * 0.6 * Math.min(1, ...fonds.values());

/** La musique s’efface tant que `qui` parle, puis remonte en douceur (`null`). Le plateau Godot est prévenu par `abonnerFond`. */
export function baisserFond(qui: "voix" | "film", part: number | null): void {
  const avant = fonds.size > 0;
  if (part === null) fonds.delete(qui);
  else fonds.set(qui, part);
  if (typeof window !== "undefined" && boucles.size > 0) {
    const c = contexte();
    if (c) for (const [cle, { gain }] of boucles) {
      gain.gain.cancelScheduledValues(c.currentTime);
      gain.gain.setTargetAtTime(volumeBoucle(cle), c.currentTime, part === null ? 0.35 : 0.08);
    }
  }
  if (avant !== fonds.size > 0) abonnesFond.forEach((cb) => cb(!avant));
}

/** Prévient quand le fond sonore doit baisser ou remonter, et dit tout de suite où l’on en est. */
export function abonnerFond(cb: (baisse: boolean) => void): () => void {
  abonnesFond.add(cb);
  cb(fonds.size > 0);
  return () => {
    abonnesFond.delete(cb);
  };
}

/**
 * Boucle de fond (musique du lobby, d’un mini-jeu) : silencieuse sans manifeste. Un seul démarrage par clé. Si le navigateur attend un
 * premier appui, la boucle part à ce moment-là, sauf si elle a été arrêtée entre-temps.
 */
export function demarrerBoucle(cle: string): void {
  if (lireSonCoupe() || boucles.has(cle)) return;
  voulues.add(cle);
  void chargerSons().then(async () => {
    const c = contexte();
    if (!c || boucles.has(cle) || !manifeste[cle]) return;
    if (c.state !== "running") await c.resume().catch(() => undefined);
    if (c.state !== "running") return;
    const buf = await tampon(cle);
    if (!buf || boucles.has(cle) || !voulues.has(cle) || lireSonCoupe()) return;
    const source = c.createBufferSource();
    const gain = c.createGain();
    source.buffer = buf;
    source.loop = true;
    gain.gain.value = volumeBoucle(cle);
    source.connect(gain).connect(c.destination);
    source.start();
    boucles.set(cle, { source, gain });
  });
}

/** Arrête une boucle avec un fondu court. */
export function arreterBoucle(cle: string): void {
  voulues.delete(cle);
  const b = boucles.get(cle);
  const ctx = contexte();
  if (!b || !ctx) return;
  boucles.delete(cle);
  const t = ctx.currentTime;
  b.gain.gain.cancelScheduledValues(t);
  b.gain.gain.setValueAtTime(b.gain.gain.value, t);
  b.gain.gain.linearRampToValueAtTime(0, t + 0.6);
  b.source.stop(t + 0.7);
  // Une musique décodée pèse des dizaines de Mo : on la rend, le navigateur garde le fichier pour la prochaine fois.
  if (cle.startsWith("musique_")) tampons.delete(cle);
}
