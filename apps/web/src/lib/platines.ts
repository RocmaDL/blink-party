// Les lecteurs audio et vidéo de la télé qui ont du son. Safari n’en autorise un que s’il a été lancé pendant un appui, et chaque lecteur
// à part : on en garde donc trois pour toute la partie, débloqués au premier appui, et on change ce qu’ils jouent.

export interface Lecteur {
  src: string;
  readonly paused: boolean;
  play(): Promise<void>;
  pause(): void;
  load(): void;
  removeAttribute(nom: string): void;
  getAttribute(nom: string): string | null;
}

/** Un dixième de seconde de silence, pour débloquer un lecteur vide. */
export const SILENCE = `data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACA${"gICA".repeat(266)}gIA=`;

const adresse = (l: Lecteur): string | null => l.getAttribute("src");

export class Platines<T extends Lecteur> {
  private readonly lecteurs: T[];
  private readonly debloques = new Set<T>();
  /** Celle qui joue, ou qui attend son heure : le préchargement n’y touche pas. */
  private prise: T | null = null;

  constructor(creer: () => T, nombre: number) {
    this.lecteurs = Array.from({ length: nombre }, creer);
  }

  /** Charge d’avance, sur une platine libre. */
  preparer(url: string): void {
    this.poser(url);
  }

  /** La platine qui va jouer `url`, déjà chargée si elle a été préparée. */
  prendre(url: string): T {
    this.prise = this.poser(url);
    return this.prise;
  }

  /** À appeler pendant un appui. Un lecteur qui joue déjà n’en a pas besoin. */
  debloquer(): void {
    for (const l of this.lecteurs) {
      if (this.debloques.has(l) || !l.paused) continue;
      if (adresse(l)) {
        // Déjà chargé : le recharger suffit à Safari, et rien ne s’entend.
        l.load();
        this.debloques.add(l);
        continue;
      }
      l.src = SILENCE;
      l.play().then(
        () => {
          this.debloques.add(l);
          this.viderSilence(l);
        },
        () => this.viderSilence(l),
      );
    }
  }

  /** Fin du mini-jeu : les lecteurs se vident, et restent débloqués. */
  toutVider(): void {
    this.lecteurs.forEach((l) => this.vider(l));
    this.prise = null;
  }

  private poser(url: string): T {
    const l = this.lecteurs.find((x) => adresse(x) === url) ?? this.lecteurs.find((x) => !adresse(x)) ?? this.lecteurs.find((x) => x !== this.prise) ?? this.lecteurs[0]!;
    if (adresse(l) !== url) {
      l.pause();
      l.src = url;
    }
    return l;
  }

  /** Une platine reprise entre-temps garde ce qu’on lui a donné. */
  private viderSilence(l: T): void {
    if (adresse(l) === SILENCE) this.vider(l);
  }

  private vider(l: T): void {
    l.pause();
    if (!adresse(l)) return;
    l.removeAttribute("src");
    l.load();
  }
}

let extraits: Platines<HTMLAudioElement> | null = null;
let film: Platines<HTMLVideoElement> | null = null;

/** Deux : l’extrait qui joue, et le suivant qui se charge. */
export const platinesExtraits = (): Platines<HTMLAudioElement> =>
  (extraits ??= new Platines(() => {
    const a = new Audio();
    a.preload = "auto";
    return a;
  }, 2));

export const platineFilm = (): Platines<HTMLVideoElement> =>
  (film ??= new Platines(() => {
    const v = document.createElement("video");
    v.playsInline = true;
    v.preload = "auto";
    return v;
  }, 1));

/** Au premier appui sur la télé. */
export function debloquerPlatines(): void {
  platinesExtraits().debloquer();
  platineFilm().debloquer();
}
