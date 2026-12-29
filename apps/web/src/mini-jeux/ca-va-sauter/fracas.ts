// L’explosion, fabriquée en direct sous le bruit enregistré (outils/son/danger.py) : le claquement, le coup dans le ventre, les
// déflagrations qui suivent, la terre qui gronde, et la bête qui rugit quand la fumée se déchire. Un rugissement d’animal, pas une voix.
// Plus la puissance monte, plus c’est grave, long et répété.

import { creerSouffle } from "./bruits";

/** Quand la bête sort de la fumée, après le blanc : l’image et le son s’y retrouvent (tele-sauter.css). */
export const RUGIT_MS = 950;

export function exploser(c: BaseAudioContext, vers: AudioNode, puissance: number): void {
  const souffle = creerSouffle(c);
  const debut = c.currentTime + 0.005;
  const sortie = c.createGain();
  sortie.gain.value = 0.55 + 0.6 * puissance;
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
  /** Monte d’un coup, puis s’éteint : `tenue` est le temps de tomber au tiers. */
  const frappe = (t: number, niveau: number, tenue: number): GainNode => {
    const g = gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(niveau, t + 0.004);
    g.gain.setTargetAtTime(0, t + 0.03, tenue);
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

  const detoner = (t: number, force: number, cote: number) => {
    const pan = c.createStereoPanner();
    pan.pan.value = cote;
    pan.connect(sortie);
    const tenue = 0.25 + 0.5 * force;
    // Le claquement, le coup grave et ses harmoniques, puis le souffle qui s’assombrit.
    bruit(t, 0.3).connect(filtre("highpass", 1400)).connect(frappe(t, 0.8 * force, 0.03)).connect(pan);
    onde("sine", 150, 27, t, 0.5 + 0.7 * force, 4 * tenue).connect(ecrase(5)).connect(frappe(t, 0.95 * force, tenue)).connect(pan);
    onde("triangle", 260, 52, t, 0.4 + 0.5 * force, 3 * tenue).connect(ecrase(4)).connect(frappe(t, 0.5 * force, 0.7 * tenue)).connect(pan);
    const sombre = filtre("lowpass", 5200);
    sombre.frequency.setValueAtTime(5200, t);
    sombre.frequency.exponentialRampToValueAtTime(130, t + 1.2 + 1.4 * force);
    bruit(t, 5 * tenue).connect(sombre).connect(ecrase(3.5)).connect(frappe(t, 0.9 * force, 1.1 * tenue)).connect(pan);
  };
  detoner(debut, 1, 0);
  // Les réserves sautent à leur tour : une seule à l’essai, quatre à la dernière bombe.
  [0.34, 0.72, 1.45, 2.2].slice(0, Math.round(4 * puissance)).forEach((dans, i) => detoner(debut + dans, 0.75 - 0.1 * i, i % 2 ? 0.6 : -0.6));

  // La terre gronde longtemps, par vagues.
  const duree = 1.6 + 2.4 * puissance;
  const vagues = gain(0.7);
  const houle = gain(0.3);
  onde("sine", 6.5, 3.2, debut, duree, duree).connect(houle).connect(vagues.gain);
  const terre = gain(0);
  terre.gain.setValueAtTime(0, debut);
  terre.gain.linearRampToValueAtTime(1, debut + 0.4);
  terre.gain.linearRampToValueAtTime(0, debut + duree);
  bruit(debut, duree).connect(filtre("lowpass", 120)).connect(ecrase(9)).connect(vagues).connect(terre).connect(sortie);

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
