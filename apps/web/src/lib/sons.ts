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
    return;
  }
  // Pas encore décodé : on lance le chargement pour la prochaine fois, et on joue le repli maintenant.
  if (manifeste[nom]) void tampon(nom);
  jouerSynthese(REPLI[nom]);
}

/** Boucle de fond (musique du lobby) : silencieuse sans manifeste. Un seul démarrage par clé. */
export function demarrerBoucle(cle: string): void {
  if (lireSonCoupe() || boucles.has(cle)) return;
  void chargerSons().then(async () => {
    const c = contexte();
    if (!c || boucles.has(cle) || !manifeste[cle]) return;
    if (c.state !== "running") await c.resume().catch(() => undefined);
    if (c.state !== "running") return;
    const buf = await tampon(cle);
    if (!buf || boucles.has(cle) || lireSonCoupe()) return;
    const source = c.createBufferSource();
    const gain = c.createGain();
    source.buffer = buf;
    source.loop = true;
    gain.gain.value = (manifeste[cle]?.volume ?? 1) * 0.6;
    source.connect(gain).connect(c.destination);
    source.start();
    boucles.set(cle, { source, gain });
  });
}

/** Arrête une boucle avec un fondu court. */
export function arreterBoucle(cle: string): void {
  const b = boucles.get(cle);
  const ctx = contexte();
  if (!b || !ctx) return;
  boucles.delete(cle);
  const t = ctx.currentTime;
  b.gain.gain.cancelScheduledValues(t);
  b.gain.gain.setValueAtTime(b.gain.gain.value, t);
  b.gain.gain.linearRampToValueAtTime(0, t + 0.6);
  b.source.stop(t + 0.7);
}
