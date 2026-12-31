"use client";

// La voix off de la télé : les fichiers /voix/<id>, dits un par un par-dessus une musique baissée. Rien si le Capitaine a
// coupé le son, ni avant le premier appui que le navigateur exige ; un fichier absent se tait. Les règles (file, urgence, quelle
// réplique pour quel moment) sont dans voix-regles.ts ; la liste des répliques dans outils/voix/repliques.json.

import { dureeVoixMs } from "@blink/shared";
import { decoderSon, telechargerSon, type OctetsSon } from "./fichier-son";
import { abonnerSon, contexteAudio, lireSonCoupe, sonDebloque } from "./son";
import { baisserFond } from "./sons";
import { creerFileVoix, type OptionsVoix } from "./voix-regles";

export type { OptionsVoix } from "./voix-regles";

/** Part de son volume que la musique garde sous la voix. */
const MUSIQUE_SOUS_VOIX = 0.3;
const PAUSE_PRECHARGEMENT_MS = 150;

/** Les fichiers tels quels, quelques dizaines de Ko chacun ; décodés seulement au moment de parler. */
const fichiers = new Map<string, Promise<OctetsSon | null>>();
const adresse = (id: string): string => `/voix/${encodeURIComponent(id)}`;

function fichier(id: string): Promise<OctetsSon | null> {
  let f = fichiers.get(id);
  if (!f) {
    f = telechargerSon(adresse(id));
    fichiers.set(id, f);
  }
  return f;
}

const file = creerFileVoix<AudioBuffer>({
  peutParler: () => !lireSonCoupe() && sonDebloque(),
  charger: async (id) => {
    const octets = await fichier(id);
    const c = contexteAudio();
    return octets && c ? decoderSon(c, adresse(id), octets) : null;
  },
  jouer: (son, fini) => {
    const c = contexteAudio()!;
    const source = c.createBufferSource();
    const gain = c.createGain();
    source.buffer = son;
    source.connect(gain).connect(c.destination);
    source.onended = fini;
    source.start();
    return () => {
      // Coupée net, une voix claque : 60 ms pour s’éteindre.
      gain.gain.setTargetAtTime(0, c.currentTime, 0.02);
      source.stop(c.currentTime + 0.06);
    };
  },
  surActive: (active) => baisserFond("voix", active ? MUSIQUE_SOUS_VOIX : null),
  maintenant: () => performance.now(),
});

let suitLeSon = false;

/** Dit une réplique, à la suite de celle en cours. `urgente` : tout de suite, à la place des autres. Sans voix juste, rien. */
export function direVoix(id: string, options?: OptionsVoix): void {
  if (typeof window === "undefined" || dureeVoixMs(id) === null) return;
  if (!suitLeSon) {
    suitLeSon = true;
    abonnerSon(() => lireSonCoupe() && file.couper());
  }
  file.dire(id, options);
}

/** Silence, et la musique remonte. `prefixe` (« objet. », « sauter. ») : ne coupe que ces répliques-là. */
export function couperVoix(prefixe?: string): void {
  file.couper(prefixe);
}

/** Va chercher ces fichiers un par un, sans gêner le reste. Rend de quoi s’arrêter. */
export function prechargerVoix(ids: readonly string[]): () => void {
  let continuer = true;
  void (async () => {
    for (const id of ids) {
      if (fichiers.has(id)) continue;
      await new Promise((suite) => setTimeout(suite, PAUSE_PRECHARGEMENT_MS));
      if (!continuer) return;
      await fichier(id);
    }
  })();
  return () => {
    continuer = false;
  };
}
