// Les sons de « Ça va sauter », fabriqués note par note. `BaseAudioContext` : les niveaux se mesurent hors écoute.

export function note(c: BaseAudioContext, type: OscillatorType, de: number, vers: number, duree: number, volume: number, dans = 0): void {
  const debut = c.currentTime + dans;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(de, debut);
  o.frequency.exponentialRampToValueAtTime(vers, debut + duree);
  g.gain.setValueAtTime(volume, debut);
  g.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  o.connect(g).connect(c.destination);
  o.start(debut);
  o.stop(debut + duree + 0.02);
}

/** Un bruit qui s’éteint, passé dans un filtre. */
function bruit(c: BaseAudioContext, duree: number, chute: number, filtre: BiquadFilterType, frequence: number, volume: number, dans = 0): void {
  const tampon = c.createBuffer(1, Math.ceil(c.sampleRate * duree), c.sampleRate);
  const x = tampon.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** chute;
  const source = c.createBufferSource();
  const f = c.createBiquadFilter();
  const g = c.createGain();
  source.buffer = tampon;
  f.type = filtre;
  f.frequency.value = frequence;
  g.gain.value = volume;
  source.connect(f).connect(g).connect(c.destination);
  source.start(c.currentTime + dans);
}

/** Un grain de mèche qui grésille. */
export const grain = (c: BaseAudioContext, volume: number): void => bruit(c, 0.03, 2, "highpass", 3200, volume);

/** Un battement de cœur : deux coups graves. */
export function battement(c: BaseAudioContext, volume: number, dans = 0): void {
  note(c, "sine", 78, 44, 0.16, volume, dans);
  note(c, "sine", 66, 40, 0.18, volume * 0.72, dans + 0.2);
  // Une octave plus haut, pour les enceintes de télé qui ne descendent pas si bas.
  note(c, "triangle", 156, 88, 0.12, volume * 0.5, dans);
  note(c, "triangle", 132, 80, 0.13, volume * 0.36, dans + 0.2);
}

/** Le sifflement de la bombe pleine : il monte, puis tient. Rend de quoi l’arrêter net. */
export function sifflement(c: BaseAudioContext): () => void {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(420, c.currentTime);
  o.frequency.exponentialRampToValueAtTime(1500, c.currentTime + 4);
  g.gain.setValueAtTime(0.0001, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.07, c.currentTime + 2.6);
  o.connect(g).connect(c.destination);
  o.start();
  return () => {
    g.gain.cancelScheduledValues(c.currentTime);
    g.gain.setTargetAtTime(0, c.currentTime, 0.012);
    o.stop(c.currentTime + 0.1);
  };
}

/** L’explosion : grave et courte, sans claquement aigu. */
export function boum(c: BaseAudioContext, dans = 0): void {
  note(c, "sine", 150, 34, 0.9, 0.34, dans);
  note(c, "triangle", 220, 58, 0.75, 0.28, dans);
  bruit(c, 0.8, 1.6, "lowpass", 1500, 0.44, dans);
}
