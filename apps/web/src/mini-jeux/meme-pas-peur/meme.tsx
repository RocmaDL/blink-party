"use client";

// Un mème à l’écran : l’animation (ou l’image), et ses textes posés dessus en HTML.
// Les modèles viennent d’Internet. S’ils tardent ou manquent, l’image de secours du jeu prend leur place, sans rien
// demander à personne. Une adresse qui a échoué n’est plus essayée de la partie.

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { MemeMontre, SupportMeme, ZoneMeme } from "@blink/shared";
import { tailleTexte } from "./texte";
import "./meme.css";

/** Au-delà, l’image de secours s’affiche : la table n’attend pas un modèle. */
const PATIENCE_MS = 5_000;

const echecs = new Set<string>();

/** Le modèle s’affiche-t-il ? `secours` : non, l’image du jeu le remplace. */
export type EtatSupport = "charge" | "pret" | "secours";

/** Suit le chargement d’un support. Rend son état, et les deux rappels à brancher sur la vidéo ou l’image. */
export function useSupport(support: SupportMeme) {
  const [suivi, setSuivi] = useState<{ src: string; etat: EtatSupport }>({ src: support.src, etat: "charge" });
  const connu: EtatSupport = suivi.src === support.src ? suivi.etat : "charge";
  const etat: EtatSupport = support.secours && echecs.has(support.src) ? "secours" : connu;
  const { src } = support;
  const remplacable = support.secours !== null;
  useEffect(() => {
    if (etat !== "charge" || !remplacable) return;
    const id = setTimeout(() => setSuivi({ src, etat: "secours" }), PATIENCE_MS);
    return () => clearTimeout(id);
  }, [etat, src, remplacable]);
  return {
    etat,
    surPret: () => setSuivi((s) => (s.src === src && s.etat === "secours" ? s : { src, etat: "pret" })),
    surEchec: () => {
      echecs.add(src);
      setSuivi({ src, etat: "secours" });
    },
  };
}
export type SuiviSupport = ReturnType<typeof useSupport>;

const moinsDeMouvement = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Une boucle muette, comme un GIF. Si l’appareil demande moins de mouvement : une seule fois, puis un appui la relance. */
function Boucle({ support, suivi }: { support: SupportMeme; suivi: SuiviSupport }) {
  const ref = useRef<HTMLVideoElement>(null);
  const { surPret, surEchec } = suivi;
  // React n’écrit pas l’attribut `muted` : sans lui, Safari et Chrome refusent la lecture automatique.
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.defaultMuted = true;
    video.muted = true;
    if (video.error) surEchec();
    else if (video.readyState >= 2) surPret();
    // Une seule fois par vidéo : `key={src}` en recrée une à chaque modèle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const lire = () => {
    const video = ref.current;
    // Refus de lecture (économie d’énergie d’un iPhone) : la première image reste, un appui relance.
    if (video?.paused) video.play().catch(() => undefined);
  };
  return (
    <video
      ref={ref}
      className="mpp-media"
      src={support.src}
      aria-label={support.alt}
      role="img"
      width={support.largeur}
      height={support.hauteur}
      autoPlay
      muted
      playsInline
      loop={!moinsDeMouvement()}
      preload="auto"
      disablePictureInPicture
      disableRemotePlayback
      onLoadedData={() => {
        surPret();
        lire();
      }}
      onError={surEchec}
      onClick={lire}
    />
  );
}

/** Le modèle seul, ou l’image de secours. */
function Support({ support, suivi }: { support: SupportMeme; suivi: SuiviSupport }) {
  if (suivi.etat === "secours" && support.secours) {
    // eslint-disable-next-line @next/next/no-img-element -- image locale déjà à sa taille, rien à optimiser.
    return <img className="mpp-media mpp-media--secours" src={support.secours.src} alt={support.secours.alt} width={1200} height={800} />;
  }
  if (support.anime) return <Boucle key={support.src} support={support} suivi={suivi} />;
  // eslint-disable-next-line @next/next/no-img-element -- servie par Imgflip ou déjà à sa taille.
  return <img key={support.src} className="mpp-media" src={support.src} alt={support.alt} width={support.largeur} height={support.hauteur} onLoad={suivi.surPret} onError={suivi.surEchec} />;
}

/** Encre et appui d’un texte. L’image de secours n’a pas les fonds blancs du modèle : le texte y est toujours clair. */
export function classesZone(zone: ZoneMeme, secours: boolean, ancre: ZoneMeme["ancre"] = zone.ancre): string {
  return `mpp-zone mpp-zone--${secours ? "clair" : zone.encre} mpp-zone--${ancre}`;
}

/** Place et taille d’un texte dans sa zone. */
export function styleZone(zone: ZoneMeme, texte: string, rapport: number): Record<string, string> {
  return {
    left: `${zone.x}%`,
    top: `${zone.y}%`,
    width: `${zone.l}%`,
    height: `${zone.h}%`,
    "--taille": `${tailleTexte(texte, zone, rapport)}cqi`,
  };
}

export interface PropsMeme extends MemeMontre {
  suivi: SuiviSupport;
  /** Fait arriver les textes un par un : on regarde l’image, puis on lit. */
  parEtapes?: boolean;
  /** À la place des textes simples : les zones à toucher de l’aperçu. */
  zones?: ReactNode;
}

/** Un mème entier, aussi grand que sa place le permet, sans jamais rogner le modèle. */
export function Meme({ support, textes, suivi, parEtapes = false, zones }: PropsMeme) {
  const secours = suivi.etat === "secours";
  const rapport = support.largeur / support.hauteur;
  return (
    <div className="mpp-place">
      <div className="mpp-meme" style={{ aspectRatio: `${support.largeur} / ${support.hauteur}`, ["--rapport" as string]: rapport }}>
        <Support support={support} suivi={suivi} />
        {zones ??
          support.zones.map((zone, i) =>
            textes[i] ? (
              <p
                key={zone.nom}
                className={`${classesZone(zone, secours)}${parEtapes ? " mpp-zone--arrive" : ""}`}
                style={{ ...styleZone(zone, textes[i], rapport), ["--rang" as string]: i }}
              >
                <span>{textes[i]}</span>
              </p>
            ) : null,
          )}
      </div>
    </div>
  );
}

/** Charge des modèles d’avance, sans les montrer. */
export function Precharge({ supports }: { supports: readonly Pick<SupportMeme, "src" | "anime">[] }) {
  return (
    <div hidden>
      {[...new Map(supports.map((s) => [s.src, s])).values()].map(({ src, anime }) =>
        anime ? (
          <video key={src} src={src} preload="auto" muted playsInline />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- invisible : elle ne sert qu’à remplir le cache.
          <img key={src} src={src} alt="" />
        ),
      )}
    </div>
  );
}
