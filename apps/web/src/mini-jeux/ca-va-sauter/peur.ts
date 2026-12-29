// Le fond sonore de la peur, joué en direct parce qu’il suit la tension sans à-coup : une montée qui n’arrive jamais en haut
// (gamme de Shepard : des notes qui montent, celles du haut s’effacent pendant que d’autres naissent en bas), un bourdon grave
// qui bat, le sifflement de la mèche, et un essaim qui tourne autour de la tête. Le tout se hache de plus en plus vite dans la panique, comme une alarme. Aucune voix.
import { creerSouffle } from "./bruits";
import { borner, essaim, folieDe } from "./logique";

const OCTAVES = 7;
const BASE_HZ = 48;

export interface Peur {
  /** À appeler souvent : la montée avance à chaque appel. */
  regler: (tension: number) => void;
  /** Se tait en `s` secondes ; `regler` la réveille. */
  taire: (s: number) => void;
  fermer: () => void;
}

/** Sature doucement : les graves gagnent des harmoniques, qu’une télé sait rendre. */
function courbe(force: number): Float32Array<ArrayBuffer> {
  return new Float32Array(Array.from({ length: 257 }, (_, i) => Math.tanh(force * (i / 128 - 1))));
}

export function creerPeur(c: AudioContext, vers: AudioNode): Peur {
  const t0 = c.currentTime;
  const gain = (valeur: number): GainNode => {
    const g = c.createGain();
    g.gain.value = valeur;
    return g;
  };
  const oscillateurs: AudioScheduledSourceNode[] = [];
  const osciller = (type: OscillatorType, hz: number): OscillatorNode => {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = hz;
    o.start(t0);
    oscillateurs.push(o);
    return o;
  };
  const filtrer = (type: BiquadFilterType, hz: number, q: number): BiquadFilterNode => {
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    return f;
  };

  const sortie = gain(0);
  sortie.connect(vers);
  // La rugosité : le volume haché de 34 à 92 fois par seconde. L’oreille l’entend comme une alarme.
  const hache = gain(1);
  hache.connect(sortie);
  const hacheur = osciller("sine", 34);
  const hacheDose = gain(0);
  hacheur.connect(hacheDose).connect(hache.gain);

  const monteeFiltre = filtrer("lowpass", 700, 0.8);
  const monteeGain = gain(0);
  monteeFiltre.connect(monteeGain).connect(hache);
  const voix = Array.from({ length: OCTAVES }, () => {
    const o = osciller("sawtooth", BASE_HZ);
    const g = gain(0);
    o.connect(g).connect(monteeFiltre);
    return { o, g, avant: 0 };
  });
  let phase = 0;

  const bourdonGain = gain(0);
  const bourdonFiltre = filtrer("lowpass", 260, 0.7);
  const sature = c.createWaveShaper();
  sature.curve = courbe(3);
  sature.connect(bourdonFiltre).connect(bourdonGain).connect(hache);
  // Une note, presque la même (elles battent), et un triton : rien ne se résout.
  const bourdons = [55, 56.1, 77.8].map((hz) => {
    const o = osciller("sawtooth", hz);
    o.connect(gain(0.33)).connect(sature);
    return { o, hz };
  });

  const bruit = c.createBufferSource();
  bruit.buffer = creerSouffle(c);
  bruit.loop = true;
  bruit.start(t0);
  oscillateurs.push(bruit);
  const sifflet = filtrer("bandpass", 1800, 7);
  const siffletGain = gain(0);
  bruit.connect(sifflet).connect(siffletGain).connect(sortie);

  // Des mouches : chacune sa note, son tremblement et son tour de salon, d’une enceinte à l’autre.
  const essaimGain = gain(0);
  const ailes = filtrer("bandpass", 1500, 0.6);
  ailes.connect(essaimGain).connect(sortie);
  const mouches = [173, 196, 214, 239, 262].map((hz, i) => {
    const o = osciller("sawtooth", hz);
    osciller("sine", 5.3 + 1.7 * i).connect(gain(9 + 2 * i)).connect(o.frequency);
    const pan = c.createStereoPanner();
    const g = gain(0.2);
    o.connect(g).connect(pan).connect(ailes);
    return { o, g, pan, hz, tour: 0.5 + 0.23 * i, depart: i * 1.9 };
  });

  let dernierA = c.currentTime;
  return {
    regler(tension) {
      const t = borner(tension);
      const f = folieDe(tension);
      const m = c.currentTime;
      const dt = Math.min(0.2, m - dernierA);
      dernierA = m;
      const vers_ = (p: AudioParam, v: number, s = 0.15) => p.setTargetAtTime(v, m, s);
      vers_(sortie.gain, 1, 0.08);
      // Une octave en 11 s au calme, en 1,3 s au bout de la panique.
      phase = (phase + (dt / (11 * (1.3 / 11) ** t)) / OCTAVES) % 1;
      voix.forEach((v, i) => {
        const place = (i / OCTAVES + phase) % 1;
        const hz = BASE_HZ * 2 ** (OCTAVES * place);
        // Revenue en bas, muette : elle y saute sans glisser.
        if (place < v.avant) v.o.frequency.setValueAtTime(hz, m);
        else v.o.frequency.setTargetAtTime(hz, m, 0.03);
        v.avant = place;
        v.g.gain.setTargetAtTime(Math.sin(Math.PI * place) ** 2 * 0.3, m, 0.03);
      });
      vers_(monteeGain.gain, 0.34 * Math.max(0, (t - 0.22) / 0.78) ** 1.5 + 0.16 * f);
      vers_(monteeFiltre.frequency, 500 + 1700 * t ** 2 + 2600 * f);
      vers_(bourdonGain.gain, 0.05 + 0.2 * t ** 1.6 + 0.14 * f);
      vers_(bourdonFiltre.frequency, 220 + 420 * t + 700 * f);
      for (const b of bourdons) vers_(b.o.frequency, b.hz * 2 ** ((3 * t + 4 * f) / 12), 0.4);
      vers_(hacheDose.gain, 0.1 * t + 0.34 * f);
      vers_(hacheur.frequency, 34 + 20 * t + 38 * f);
      vers_(sifflet.frequency, 1700 + 1800 * t + 2300 * f);
      vers_(siffletGain.gain, 0.22 * Math.max(0, (t - 0.5) / 0.5) ** 2 + 0.2 * f);
      // Plus il y a de mouches, plus elles sont près : leur note monte, elles tournent plus vite.
      const nuee = essaim(t);
      vers_(essaimGain.gain, 0.34 * nuee ** 1.4);
      for (const { o, g, pan, hz, tour, depart } of mouches) {
        const angle = depart + m * tour * (1.6 + 1.2 * f);
        vers_(pan.pan, Math.sin(angle), 0.05);
        vers_(g.gain, 0.12 + 0.1 * Math.cos(angle * 1.3), 0.05);
        vers_(o.frequency, hz * (1 + 0.16 * nuee + 0.05 * Math.sin(angle * 2.7)), 0.08);
      }
    },
    taire(s) {
      sortie.gain.cancelScheduledValues(c.currentTime);
      sortie.gain.setTargetAtTime(0, c.currentTime, s / 4);
    },
    fermer() {
      sortie.gain.setTargetAtTime(0, c.currentTime, 0.08);
      for (const o of oscillateurs) o.stop(c.currentTime + 0.6);
      window.setTimeout(() => sortie.disconnect(), 900);
    },
  };
}
