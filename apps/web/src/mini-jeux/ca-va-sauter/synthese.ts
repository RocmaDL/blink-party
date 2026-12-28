// Les petits retours de « Ça va sauter » fabriqués note par note : mot accepté, mot refusé. Le reste vient d’outils/son.

export function note(c: BaseAudioContext, vers: AudioNode, type: OscillatorType, de: number, a: number, duree: number, volume: number, dans = 0): void {
  const debut = c.currentTime + dans;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(de, debut);
  o.frequency.exponentialRampToValueAtTime(a, debut + duree);
  g.gain.setValueAtTime(volume, debut);
  g.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  o.connect(g).connect(vers);
  o.start(debut);
  o.stop(debut + duree + 0.02);
}
