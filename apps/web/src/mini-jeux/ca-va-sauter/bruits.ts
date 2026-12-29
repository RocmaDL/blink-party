// Les bruits de la bête qui approche, fabriqués en direct, donc sans fichier à charger : ses pas, son grognement, ses mâchoires.
// Un grognement d’animal, jamais une voix. Chaque bruit est différent du précédent.

export interface Bruits {
  /** Un pas de géant, à gauche (−1) ou à droite (1). */
  pas: (force: number, cote: number) => void;
  grogner: (force: number) => void;
  /** Les mâchoires claquent. */
  croquer: () => void;
  /** Tout s’arrête net. */
  taire: () => void;
}

const autour = (valeur: number, ecart: number): number => valeur * (1 + (Math.random() * 2 - 1) * ecart);

/** Sature : un grave gagne des harmoniques, qu’une petite enceinte sait rendre. */
function saturation(force: number): Float32Array<ArrayBuffer> {
  return new Float32Array(Array.from({ length: 257 }, (_, i) => Math.tanh(force * (i / 128 - 1))));
}

/** Deux secondes de souffle, à partager. */
export function creerSouffle(c: BaseAudioContext): AudioBuffer {
  const tampon = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const x = tampon.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
  return tampon;
}

/** Le dernier garde-fou avant l’enceinte : ce qui dépasse est retenu au lieu de grésiller. */
export function creerLimite(c: BaseAudioContext, vers: AudioNode): AudioNode {
  const limite = c.createDynamicsCompressor();
  limite.threshold.value = -3;
  limite.knee.value = 0;
  limite.ratio.value = 20;
  limite.attack.value = 0.001;
  limite.release.value = 0.08;
  limite.connect(vers);
  return limite;
}

/** Le tout dernier garde-fou, juste avant l’enceinte : le limiteur laisse passer le début d’un choc, celui-ci non. Rien ne dépasse 0,93. */
export function creerPlafond(c: BaseAudioContext): AudioNode {
  const entree = c.createGain();
  entree.gain.value = 0.5; // la courbe va de -1 à 1 : elle couvre ainsi le double
  const courbe = c.createWaveShaper();
  courbe.curve = new Float32Array(Array.from({ length: 2049 }, (_, i) => {
    const x = (i / 1024 - 1) * 2;
    const fort = Math.abs(x) - 0.75;
    return fort <= 0 ? x : Math.sign(x) * (0.75 + 0.18 * Math.tanh(fort / 0.18));
  }));
  entree.connect(courbe).connect(c.destination);
  return entree;
}

export function creerBruits(c: BaseAudioContext, vers: AudioNode): Bruits {
  const souffle = creerSouffle(c);
  const enCours = new Set<{ sources: AudioScheduledSourceNode[]; sortie: GainNode }>();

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
  const sature = (force: number): WaveShaperNode => {
    const s = c.createWaveShaper();
    s.curve = saturation(force);
    return s;
  };
  /** Une prise : ses sources partent ensemble, s’arrêtent après `duree`, et peuvent se couper d’un coup. */
  const prise = (duree: number, niveau: number, cote = 0) => {
    const t = c.currentTime + 0.005;
    const sortie = gain(niveau);
    const pan = c.createStereoPanner();
    pan.pan.value = cote;
    sortie.connect(pan).connect(vers);
    const sources: AudioScheduledSourceNode[] = [];
    const p = { sources, sortie };
    enCours.add(p);
    const lancer = <T extends AudioScheduledSourceNode>(s: T): T => {
      sources.push(s);
      s.start(t);
      s.stop(t + duree);
      return s;
    };
    const bruit = () => {
      const s = c.createBufferSource();
      s.buffer = souffle;
      s.loop = true;
      s.loopStart = Math.random();
      return lancer(s);
    };
    const onde = (type: OscillatorType, hz: number) => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = hz;
      return lancer(o);
    };
    window.setTimeout(() => {
      enCours.delete(p);
      pan.disconnect();
    }, (duree + 0.3) * 1000);
    return { t, sortie, bruit, onde };
  };

  return {
    pas(force, cote) {
      const { t, sortie, bruit, onde } = prise(1.1, 0.5 + 0.55 * force, 0.4 * cote);
      const hz = autour(92, 0.06);
      const coup = onde("sine", hz);
      coup.frequency.setValueAtTime(hz, t);
      coup.frequency.exponentialRampToValueAtTime(31, t + 0.32);
      const corps = gain(0);
      corps.gain.setValueAtTime(0, t);
      corps.gain.linearRampToValueAtTime(1, t + 0.008);
      corps.gain.setTargetAtTime(0, t + 0.06, 0.16);
      coup.connect(corps).connect(sature(3.4)).connect(filtre("lowpass", 420)).connect(sortie);
      // La terre qui cède, puis la vaisselle qui tremble un peu après.
      const terre = gain(0);
      terre.gain.setValueAtTime(0.55, t);
      terre.gain.setTargetAtTime(0, t + 0.02, 0.07);
      bruit().connect(filtre("lowpass", autour(300, 0.2))).connect(terre).connect(sortie);
      const vaisselle = gain(0);
      vaisselle.gain.setValueAtTime(0, t + 0.07);
      vaisselle.gain.linearRampToValueAtTime(0.1 + 0.1 * force, t + 0.1);
      vaisselle.gain.setTargetAtTime(0, t + 0.12, 0.16);
      const grelot = gain(0);
      onde("square", autour(23, 0.2)).connect(grelot.gain);
      bruit().connect(filtre("bandpass", autour(3100, 0.15), 9)).connect(grelot).connect(vaisselle).connect(sortie);
    },

    grogner(force) {
      const duree = autour(1.5, 0.2);
      const { t, sortie, bruit, onde } = prise(duree + 0.2, 0.75 + 0.5 * force, Math.random() - 0.5);
      const enveloppe = gain(0);
      enveloppe.gain.setValueAtTime(0, t);
      enveloppe.gain.linearRampToValueAtTime(0.7, t + duree * 0.22);
      enveloppe.gain.linearRampToValueAtTime(1, t + duree * 0.6);
      enveloppe.gain.linearRampToValueAtTime(0, t + duree);
      // La gorge : une note très grave qui tremble au hasard, hachée comme un roulement.
      const hz = autour(66, 0.12);
      const gorge = onde("sawtooth", hz);
      gorge.frequency.setValueAtTime(hz * 0.86, t);
      gorge.frequency.linearRampToValueAtTime(hz * (1.12 + 0.2 * force), t + duree * 0.55);
      gorge.frequency.linearRampToValueAtTime(hz * 0.7, t + duree);
      const tremble = gain(150);
      bruit().connect(filtre("lowpass", 22)).connect(tremble).connect(gorge.frequency);
      const roulement = gain(0.55);
      const dose = gain(0.45);
      onde("sawtooth", autour(27, 0.12)).connect(dose).connect(roulement.gain);
      gorge.connect(sature(5)).connect(roulement);
      const rauque = gain(0.5);
      bruit().connect(rauque).connect(roulement);
      // Trois résonances basses : une grande gueule, pas une bouche humaine.
      for (const [centre, q, part] of [[170, 1.6, 1], [430, 3, 0.8], [980, 4, 0.35 + 0.35 * force]] as const) roulement.connect(filtre("bandpass", autour(centre, 0.1), q)).connect(gain(part)).connect(enveloppe);
      enveloppe.connect(sortie);
    },

    croquer() {
      const { t, sortie, bruit, onde } = prise(0.9, 1.25);
      // Deux claquements d’os serrés, sur un choc grave.
      for (const [dans, part] of [[0, 1], [0.045, 0.6]] as const) {
        const os = gain(0);
        os.gain.setValueAtTime(0, t + dans);
        os.gain.linearRampToValueAtTime(part, t + dans + 0.002);
        os.gain.setTargetAtTime(0, t + dans + 0.004, 0.022);
        bruit().connect(filtre("bandpass", 1500 - 6000 * dans, 1.4)).connect(os).connect(sortie);
      }
      const choc = onde("sine", 150);
      choc.frequency.setValueAtTime(150, t);
      choc.frequency.exponentialRampToValueAtTime(38, t + 0.25);
      const corps = gain(1);
      corps.gain.setValueAtTime(1, t);
      corps.gain.setTargetAtTime(0, t + 0.05, 0.13);
      choc.connect(corps).connect(sature(4)).connect(sortie);
    },

    taire() {
      for (const { sources, sortie } of enCours) {
        sortie.gain.setTargetAtTime(0, c.currentTime, 0.01);
        for (const s of sources) s.stop(c.currentTime + 0.06);
      }
    },
  };
}
