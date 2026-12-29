"use client";

// Effets sonores de la Télé, générés en Web Audio (aucun fichier). Le muet vient du Capitaine (réglage « Son de la télé »).
// Intentions de direction-artistique/09-son.md : sons courts, ronds, sans agressivité.

export type Effet =
  | "clin"
  | "pas"
  | "piece_gain"
  | "piece_perte"
  | "de"
  | "blink_achete"
  | "paupieres"
  | "tic"
  | "fanfare"
  | "arrivee"
  | "chaos";

let ctx: AudioContext | null = null;
// Muet commandé par le Capitaine (`etat.reglages.sonTele`) : plus aucun réglage local sur la télé.
let coupe = false;
const ecouteurs = new Set<() => void>();

/** Vrai si le Capitaine a coupé le son de la télé (absent = son actif, serveur plus ancien). */
export function sonCoupeDepuis(reglages: { sonTele?: boolean } | undefined): boolean {
  return reglages?.sonTele === false;
}

export function lireSonCoupe(): boolean {
  return coupe;
}

export function reglerSonCoupe(valeur: boolean): void {
  if (coupe === valeur) return;
  coupe = valeur;
  ecouteurs.forEach((cb) => cb());
}

export function abonnerSon(cb: () => void): () => void {
  ecouteurs.add(cb);
  return () => {
    ecouteurs.delete(cb);
  };
}

/** Contexte audio partagé par `son.ts` et `sons.ts` (un seul déblocage pour tout). */
export function contexteAudio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Classe = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Classe) return null;
    ctx = new Classe();
  }
  return ctx;
}

/** À appeler à chaque geste : les navigateurs interdisent le son avant le premier, et un iPhone verrouillé le coupe (« interrupted »). */
export function debloquerSon(): boolean {
  const c = contexteAudio();
  if (!c) return false;
  if (c.state !== "running") void c.resume().catch(() => undefined);
  return c.state === "running";
}

export function sonDebloque(): boolean {
  return ctx?.state === "running";
}

function note(c: AudioContext, freq: number, debut: number, duree: number, type: OscillatorType = "triangle", volume = 0.18, glisse?: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, debut);
  if (glisse) o.frequency.exponentialRampToValueAtTime(glisse, debut + duree);
  g.gain.setValueAtTime(0.0001, debut);
  g.gain.exponentialRampToValueAtTime(volume, debut + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  o.connect(g).connect(c.destination);
  o.start(debut);
  o.stop(debut + duree + 0.05);
}

export function jouer(effet: Effet): void {
  if (coupe) return;
  const c = contexteAudio();
  if (!c || c.state !== "running") return;
  const t = c.currentTime;
  switch (effet) {
    case "clin":
      note(c, 880, t, 0.09, "sine", 0.14, 1320);
      note(c, 1320, t + 0.13, 0.16, "sine", 0.12);
      break;
    case "pas":
      note(c, 300, t, 0.08, "triangle", 0.12, 420);
      break;
    case "piece_gain":
      note(c, 988, t, 0.1, "triangle", 0.14);
      note(c, 1319, t + 0.09, 0.22, "triangle", 0.14);
      break;
    case "piece_perte":
      note(c, 392, t, 0.12, "triangle", 0.14);
      note(c, 262, t + 0.1, 0.26, "triangle", 0.14);
      break;
    case "de":
      for (let i = 0; i < 5; i++) note(c, 220 + ((i * 97) % 160), t + i * 0.07, 0.05, "square", 0.05);
      note(c, 660, t + 0.4, 0.2, "triangle", 0.14);
      break;
    case "blink_achete":
      [523, 659, 784, 1047].forEach((f, i) => note(c, f, t + i * 0.11, 0.3, "triangle", 0.15));
      break;
    case "paupieres":
      note(c, 520, t, 0.22, "sine", 0.12, 180);
      note(c, 180, t + 0.32, 0.28, "sine", 0.12, 520);
      break;
    case "tic":
      note(c, 1000, t, 0.04, "square", 0.05);
      break;
    case "arrivee":
      note(c, 523, t, 0.12, "triangle", 0.15);
      note(c, 784, t + 0.1, 0.2, "triangle", 0.15);
      break;
    case "chaos":
      note(c, 200, t, 0.9, "sawtooth", 0.06, 800);
      break;
    case "fanfare":
      [392, 523, 659, 784, 1047].forEach((f, i) => note(c, f, t + i * 0.14, i === 4 ? 0.7 : 0.22, "triangle", 0.16));
      break;
  }
}
