// Un son de la page existe en deux copies : Ogg, et MP3 pour Safari, qui ne lit l’Ogg que depuis la version 18.4 (outils/son/mp3.py).
// La première copie refusée fait passer toute la page à l’autre : on ne se fie pas au numéro de version, seulement à ce qui se décode.

export type FormatSon = "ogg" | "mp3";
export interface OctetsSon {
  format: FormatSon;
  octets: ArrayBuffer;
}

/** Ce qu’un MP3 de boucle porte en plus, devant et derrière (outils/son/mp3.py) : la page tourne à l’intérieur, sans trou. */
export const MARGE_BOUCLE_S = 0.1;

/** `lit` : `canPlayType` d’un élément audio. Sa réponse n’est qu’un départ. */
export const formatDeDepart = (lit: (type: string) => string): FormatSon =>
  lit('audio/ogg; codecs="vorbis"') && lit('audio/ogg; codecs="opus"') ? "ogg" : "mp3";

let format: FormatSon | null = null;
function formatCourant(): FormatSon {
  format ??= formatDeDepart((type) => document.createElement("audio").canPlayType(type));
  return format;
}

const chercher = (adresse: string, f: FormatSon): Promise<OctetsSon | null> =>
  fetch(`${adresse}.${f}`)
    .then(async (r) => (r.ok ? { format: f, octets: await r.arrayBuffer() } : null))
    .catch(() => null);

/** Le fichier tel quel, dans la copie que ce navigateur lit. `adresse` sans extension : « /voix/chaos.bon ». */
export const telechargerSon = (adresse: string): Promise<OctetsSon | null> => chercher(adresse, formatCourant());

/** Prêt à jouer, ou `null`. `deja` : des octets déjà là. Illisibles, le son est redemandé dans l’autre copie, et toute la page la suit. */
export async function decoderSon(c: BaseAudioContext, adresse: string, deja?: OctetsSon | null): Promise<AudioBuffer | null> {
  const garde = deja?.format === formatCourant() ? deja : null;
  const premier = garde ?? (await telechargerSon(adresse));
  if (!premier) return null;
  try {
    // Copie : le décodage vide le tampon qu’on lui donne, et des octets gardés peuvent resservir.
    return await c.decodeAudioData(garde ? premier.octets.slice(0) : premier.octets);
  } catch {
    const autre: FormatSon = premier.format === "ogg" ? "mp3" : "ogg";
    const second = await chercher(adresse, autre);
    if (!second) return null;
    try {
      const tampon = await c.decodeAudioData(second.octets);
      format = autre;
      return tampon;
    } catch {
      return null;
    }
  }
}

/** « bombe_tic.ogg » dans le manifeste, `/son/bombe_tic` ici : la copie se choisit au chargement. */
export const adresseSon = (fichier: string): string => `/son/${fichier.replace(/\.ogg$/, "")}`;

/** Règle une source qui tourne en rond, et dit d’où elle part. `dureeS` : un tour, sans les marges du MP3. */
export function reglerBoucle(source: AudioBufferSourceNode, dureeS: number | undefined, depuisS = 0): number {
  source.loop = true;
  const total = source.buffer?.duration ?? 0;
  if (!dureeS || total < dureeS + MARGE_BOUCLE_S) return total ? depuisS % total : 0;
  source.loopStart = MARGE_BOUCLE_S;
  source.loopEnd = MARGE_BOUCLE_S + dureeS;
  return MARGE_BOUCLE_S + (depuisS % dureeS);
}
