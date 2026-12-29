"use client";

// Un mème à l’écran : l’animation (ou l’image), et ses textes posés dessus en HTML.
// Les modèles viennent d’Internet. S’ils tardent ou manquent, l’image de secours du jeu prend leur place, sans rien
// demander à personne. Une adresse qui a échoué n’est plus essayée de la partie.

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { MemeMontre, SupportMeme, ZoneMeme } from "@blink/shared";
import { insecables } from "../../lib/format";
import { tailleTexte, tiennentA } from "./texte";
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
function Boucle({ support, suivi, fige }: { support: SupportMeme; suivi: SuiviSupport; fige: boolean }) {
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
    const video = fige ? null : ref.current;
    // Refus de lecture (économie d’énergie d’un iPhone) : la première image reste, un appui relance.
    if (video?.paused) video.play().catch(() => undefined);
  };
  return (
    <video
      ref={ref}
      className="mpp-media"
      // Figée : `#t=0.1` fait dessiner la première image à Safari, qui sinon laisse un rectangle noir.
      src={fige ? `${support.src}#t=0.1` : support.src}
      aria-label={support.alt}
      role="img"
      width={support.largeur}
      height={support.hauteur}
      autoPlay={!fige}
      muted
      playsInline
      loop={!moinsDeMouvement()}
      preload={fige ? "metadata" : "auto"}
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
function Support({ support, suivi, fige = false }: { support: SupportMeme; suivi: SuiviSupport; fige?: boolean }) {
  if (suivi.etat === "secours" && support.secours) {
    // eslint-disable-next-line @next/next/no-img-element -- image locale déjà à sa taille, rien à optimiser.
    return <img className="mpp-media mpp-media--secours" src={support.secours.src} alt={support.secours.alt} width={1200} height={800} />;
  }
  if (support.anime) return <Boucle key={support.src} support={support} suivi={suivi} fige={fige} />;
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
  /** Une vignette : la première image seulement. Huit vidéos à la fois, c’est trop pour un téléphone. */
  fige?: boolean;
  /** À la place des textes simples : les zones à toucher de l’aperçu. */
  zones?: ReactNode;
}

/** Moitié haute ou moitié basse de l’image : c’est là que le texte va quand le mème passe en bandes. */
const enHaut = (z: ZoneMeme): boolean => z.y + z.h / 2 < 50;

/**
 * Un petit mème aux textes trop longs pour leurs zones : l’image au milieu, sans rien rogner, les textes par-dessus, en haut et
 * en bas, sur toute la largeur de la case. Ils gardent ainsi la taille lisible du canapé.
 */
function MemeEnBandes({ meme: { support, textes } }: { meme: MemeMontre }) {
  const suivi = useSupport(support);
  const bande = (haut: boolean) => (
    <div className="mpp-bande">
      {support.zones.map((z, i) => (enHaut(z) === haut && textes[i] ? <p key={z.nom} className="mpp-zone--clair">{insecables(textes[i])}</p> : null))}
    </div>
  );
  return (
    <div className="mpp-place">
      <div className="mpp-meme mpp-meme--bandes">
        <Support support={support} suivi={suivi} />
        <div className="mpp-bandes">{bande(true)}{bande(false)}</div>
      </div>
    </div>
  );
}

/** Un mème dans une case de `place` px : ses textes ne descendent jamais sous `taille` px. */
export function MemeEnCase({ meme, place, taille }: { meme: MemeMontre; place: { largeur: number; hauteur: number }; taille: number }) {
  const { zones, largeur, hauteur } = meme.support;
  return tiennentA(taille, meme.textes.map(insecables), zones, largeur / hauteur, place) ? <MemeSeul meme={meme} /> : <MemeEnBandes meme={meme} />;
}

/** L’image seule, pour reconnaître un mème sur le téléphone. Ses textes restent lus par les lecteurs d’écran. */
export function MemeSansTexte({ meme: { support, textes } }: { meme: MemeMontre }) {
  return (
    <>
      <Support support={support} suivi={useSupport(support)} fige />
      <span className="sr-only">{textes.filter(Boolean).join(". ")}</span>
    </>
  );
}

/** Un mème entier, aussi grand que sa place le permet, sans jamais rogner le modèle. */
export function Meme({ support, textes, suivi, parEtapes = false, fige = false, zones }: PropsMeme) {
  const secours = suivi.etat === "secours";
  const rapport = support.largeur / support.hauteur;
  return (
    <div className="mpp-place" style={{ ["--rapport" as string]: rapport }}>
      <div className="mpp-meme" style={{ aspectRatio: `${support.largeur} / ${support.hauteur}` }}>
        <Support support={support} suivi={suivi} fige={fige} />
        {zones ??
          support.zones.map((zone, i) => {
            const texte = insecables(textes[i] ?? "");
            return texte ? (
              <p
                key={zone.nom}
                className={`${classesZone(zone, secours)}${parEtapes ? " mpp-zone--arrive" : ""}`}
                style={{ ...styleZone(zone, texte, rapport), ["--rang" as string]: i }}
              >
                <span>{texte}</span>
              </p>
            ) : null;
          })}
      </div>
    </div>
  );
}

/** Un mème qui suit lui-même son chargement : pour en montrer plusieurs à la fois. */
export function MemeSeul({ meme, fige }: { meme: MemeMontre; fige?: boolean }) {
  return <Meme support={meme.support} textes={meme.textes} suivi={useSupport(meme.support)} fige={fige} />;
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
