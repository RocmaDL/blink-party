// L’explosion, fabriquée en direct sous le bruit enregistré (outils/son/danger.py) : le claquement, le coup dans le ventre, les
// déflagrations qui suivent, la terre qui gronde, et la bête qui rugit quand la fumée se déchire. Un rugissement d’animal, pas une voix.
// Plus la puissance monte, plus c’est long et répété. Le volume, lui, est toujours au maximum (Rocma, 29/12/2026) : la sortie sature
// exprès, contre un mur. Les basses vivent entre 50 et 120 Hz, saturées pour porter leurs harmoniques : plus bas, une télé ne rend rien.

import { creerSouffle } from "./bruits";
import { DEPARTS_S, salves } from "./logique";

/** Quand la bête sort de la fumée, après le blanc : l’image et le son s’y retrouvent (tele-sauter.css). */
export const RUGIT_MS = 950;

/** Au-delà, l’enceinte couperait elle-même, plus sale. */
const PLAFOND = 0.98;
/** Combien de fois trop fort on pousse : la crête ne bouge plus, tout le reste monte jusqu’à elle. */
const POUSSEE = 2.6;

/** La sortie de l’explosion : tout s’écrase contre le maximum, sans limiteur qui baisserait le reste après chaque choc. */
export function creerMur(c: BaseAudioContext): { entree: GainNode; sortie: AudioNode } {
  const entree = c.createGain();
  entree.gain.value = 0.25; // la courbe va de -1 à 1 : elle couvre ainsi quatre fois plus
  const mur = c.createWaveShaper();
  mur.curve = new Float32Array(Array.from({ length: 4097 }, (_, i) => PLAFOND * Math.tanh(POUSSEE * 4 * (i / 2048 - 1))));
  entree.connect(mur).connect(c.destination);
  return { entree, sortie: mur };
}

export function exploser(c: BaseAudioContext, vers: AudioNode, puissance: number): void {
  const souffle = creerSouffle(c);
  const debut = c.currentTime + 0.005;
  const sortie = c.createGain();
  sortie.connect(vers);

  const gain = (valeur: number): GainNode => {
    const g = c.createGain();
    g.gain.value = valeur;
    return g;
  };
  const filtre = (type: BiquadFilterType, hz: number, q = 0.7): BiquadFilterNode => {
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    return f;
  };
  /** Écrase le son contre le plafond : dense et énorme, au lieu d’un pic qui passe. */
  const ecrase = (force: number): WaveShaperNode => {
    const s = c.createWaveShaper();
    s.curve = new Float32Array(Array.from({ length: 513 }, (_, i) => Math.tanh(force * (i / 256 - 1))));
    return s;
  };
  /** Monte d’un coup, reste en haut le temps de `plein`, puis s’éteint : `tenue` est le temps de tomber au tiers. */
  const frappe = (t: number, niveau: number, plein: number, tenue: number): GainNode => {
    const g = gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(niveau, t + 0.003);
    g.gain.setValueAtTime(niveau, t + plein);
    g.gain.setTargetAtTime(0, t + plein, tenue);
    return g;
  };
  const bruit = (t: number, duree: number): AudioBufferSourceNode => {
    const s = c.createBufferSource();
    s.buffer = souffle;
    s.loop = true;
    s.start(t, Math.random());
    s.stop(t + duree);
    return s;
  };
  const onde = (type: OscillatorType, de: number, a: number, t: number, glisse: number, duree: number): OscillatorNode => {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(de, t);
    o.frequency.exponentialRampToValueAtTime(a, t + glisse);
    o.start(t);
    o.stop(t + duree);
    return o;
  };

  // Les basses et le reste saturent chacun de leur côté : ensemble, le grave avalerait le claquement.
  const basses = gain(1);
  basses.connect(ecrase(2.4)).connect(gain(0.95)).connect(sortie);
  const souffles = gain(1);
  souffles.connect(ecrase(2)).connect(gain(0.75)).connect(sortie);

  /** `ton` : plus grave ou plus aigu. `ventre` : sans la basse, pour les doublures : décalée de 10 ms, elle s’annulerait à 50 Hz. */
  const detoner = (t: number, force: number, cote: number, ton = 1, ventre = true) => {
    const pan = c.createStereoPanner();
    pan.pan.value = cote;
    pan.connect(souffles);
    const plein = 0.12 + 0.4 * force * (0.5 + 0.5 * puissance);
    const tenue = 0.2 + 0.45 * force;
    const fin = plein + 6 * tenue;
    // Le coup de poing, puis la basse qui tombe et reste dans ce qu’une télé sait rendre, avec sa quinte.
    if (ventre) onde("sine", 340, 55, t, 0.11, 0.4).connect(frappe(t, 1.2 * force, 0.05, 0.05)).connect(basses);
    if (ventre) for (const [type, haut, milieu, bas, pousse, niveau] of [["sine", 170, 76, 47, 7, 1], ["triangle", 255, 114, 70, 4, 0.4]] as const) {
      const o = onde(type, haut, milieu, t, 0.09, fin);
      o.frequency.exponentialRampToValueAtTime(bas, t + 1.1 + 0.7 * force);
      o.connect(ecrase(pousse)).connect(frappe(t, niveau * force, plein, tenue)).connect(basses);
    }
    // Le claquement qui déchire, puis le souffle qui s’assombrit.
    bruit(t, 0.6).connect(filtre("highpass", 900 * ton)).connect(frappe(t, 1.6 * force, 0.07, 0.05)).connect(pan);
    const sombre = filtre("lowpass", 7500 * ton);
    sombre.frequency.setValueAtTime(7500 * ton, t);
    sombre.frequency.exponentialRampToValueAtTime(260 * ton, t + 1.4 + 1.6 * force);
    bruit(t, fin).connect(sombre).connect(ecrase(6)).connect(frappe(t, 1.1 * force, plein, 1.1 * tenue)).connect(pan);
  };
  // Quatre fois presque ensemble, chacune à sa hauteur et de son côté : une seule explosion, énorme.
  DEPARTS_S.forEach((dans, i) => detoner(debut + dans, i ? 0.8 : 1, [0, -0.7, 0.7, 0][i] ?? 0, [1, 0.8, 1.25, 0.65][i], i === 0));
  // Puis elle recommence.
  salves(puissance).forEach((dans, i) => detoner(debut + dans, 1 - 0.05 * i, i % 2 ? 0.5 : -0.5, 1 - 0.07 * i));

  // La terre gronde longtemps, par vagues.
  const duree = 2.2 + 2.6 * puissance;
  const vagues = gain(0.7);
  const houle = gain(0.3);
  onde("sine", 6.5, 3.2, debut, duree, duree).connect(houle).connect(vagues.gain);
  const terre = gain(0);
  terre.gain.setValueAtTime(0, debut);
  terre.gain.linearRampToValueAtTime(1, debut + 0.4);
  terre.gain.linearRampToValueAtTime(0, debut + duree);
  bruit(debut, duree).connect(filtre("bandpass", 78, 1.1)).connect(ecrase(14)).connect(vagues).connect(terre).connect(basses);

  // La bête : trois gorges désaccordées, une gueule qui s’ouvre puis se referme.
  const t = debut + RUGIT_MS / 1000;
  const cri = 1.3 + 1.1 * puissance;
  const poitrine = gain(0);
  poitrine.gain.setValueAtTime(0, t);
  poitrine.gain.linearRampToValueAtTime(0.95 * puissance, t + 0.14);
  poitrine.gain.setValueAtTime(0.95 * puissance, t + 0.55 * cri);
  poitrine.gain.linearRampToValueAtTime(0, t + cri);
  poitrine.connect(sortie);
  const gorge = gain(0.5);
  const hachure = gain(0.5);
  onde("sawtooth", 34, 21, t, cri, cri).connect(hachure).connect(gorge.gain);
  for (const hz of [58, 61.5, 87]) {
    const o = onde("sawtooth", hz, hz * 0.62, t, cri, cri);
    bruit(t, cri).connect(filtre("lowpass", 26)).connect(gain(170)).connect(o.frequency);
    o.connect(gain(0.6)).connect(gorge);
  }
  bruit(t, cri).connect(gain(0.7)).connect(gorge);
  const machoire = ecrase(6);
  gorge.connect(machoire);
  for (const [de, a, q, part] of [[180, 340, 1.2, 1], [420, 1050, 2.2, 0.9], [1300, 2300, 3, 0.4]] as const) {
    const f = filtre("bandpass", de, q);
    f.frequency.setValueAtTime(de, t);
    f.frequency.linearRampToValueAtTime(a, t + 0.35 * cri);
    f.frequency.linearRampToValueAtTime(de * 0.8, t + cri);
    machoire.connect(f).connect(gain(part)).connect(poitrine);
  }

  window.setTimeout(() => sortie.disconnect(), 7000);
}
