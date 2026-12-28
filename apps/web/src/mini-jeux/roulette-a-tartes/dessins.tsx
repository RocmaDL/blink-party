// Dessins de « La roulette à tartes », communs au téléphone et à la vue de secours de la télé : projectiles, gadgets, vies.
// Aplats et contour nuit, comme les pions. Aucun jaune : il est au Blink.
import type { ReactNode } from "react";
import type { GadgetRoulette, ProjectileRoulette } from "@blink/shared";
import "./dessins-tartes.css";

const NUIT = { stroke: "var(--c-nuit)", strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const FIN = { ...NUIT, strokeWidth: 3.5 } as const;

function Svg({ taille, className = "", children }: { taille?: number; className?: string; children: ReactNode }) {
  return <svg className={`rlt-dessin ${className}`} viewBox="0 0 120 120" style={taille ? { width: taille, height: taille } : undefined} aria-hidden="true">{children}</svg>;
}

/** Une tarte à la crème, sûre d’elle. */
function Tarte() {
  return (
    <>
      <path d="M16 70 L30 101 Q60 114 90 101 L104 70 Z" fill="var(--d-ambre)" {...NUIT} />
      <path d="M36 88 L42 104 M52 92 L55 108 M68 92 L65 108 M84 88 L78 104" fill="none" stroke="var(--d-terre)" strokeWidth={4} strokeLinecap="round" />
      <path d="M12 72 Q2 58 17 51 Q16 35 34 36 Q42 20 60 26 Q78 20 86 36 Q104 35 103 51 Q118 58 108 72 Q100 82 90 75 Q82 86 70 77 Q60 88 50 77 Q38 86 30 75 Q20 82 12 72Z" fill="var(--c-lampe)" {...NUIT} />
      <path d="M60 14 Q66 4 76 6" fill="none" {...FIN} />
      <circle cx="60" cy="21" r="10" fill="var(--c-store)" {...NUIT} />
      <ellipse cx="47" cy="54" rx="4.6" ry="6.4" fill="var(--c-nuit)" />
      <ellipse cx="73" cy="54" rx="4.6" ry="6.4" fill="var(--c-nuit)" />
      <path d="M39 43 L52 47 M81 43 L68 47" fill="none" {...FIN} />
      <path d="M50 66 Q61 73 71 64" fill="none" {...FIN} />
    </>
  );
}

/** Un cornet qui crache des confettis. */
function Confettis() {
  return (
    <>
      <path d="M14 108 L38 52 L70 84 Z" fill="var(--c-lampe)" {...NUIT} />
      <path d="M23 88 L36 101 M31 69 L54 92" fill="none" stroke="var(--c-store)" strokeWidth={6} strokeLinecap="round" />
      <ellipse cx="54" cy="68" rx="22" ry="8" transform="rotate(45 54 68)" fill="var(--c-brume)" {...NUIT} />
      <path d="M56 50 Q46 36 58 28 Q70 20 60 8" fill="none" stroke="var(--c-nuit)" strokeWidth={11} strokeLinecap="round" />
      <path d="M56 50 Q46 36 58 28 Q70 20 60 8" fill="none" stroke="var(--j-rose)" strokeWidth={5} strokeLinecap="round" />
      <path d="M73 66 Q88 76 96 64 Q103 53 114 62" fill="none" stroke="var(--c-nuit)" strokeWidth={11} strokeLinecap="round" />
      <path d="M73 66 Q88 76 96 64 Q103 53 114 62" fill="none" stroke="var(--j-lagon)" strokeWidth={5} strokeLinecap="round" />
      <rect x="80" y="16" width="15" height="11" rx="2" transform="rotate(28 87 21)" fill="var(--j-pomme)" {...FIN} />
      <rect x="100" y="36" width="13" height="10" rx="2" transform="rotate(-24 106 41)" fill="var(--c-store)" {...FIN} />
      <rect x="86" y="88" width="15" height="11" rx="2" transform="rotate(-18 93 93)" fill="var(--j-lilas)" {...FIN} />
      <rect x="30" y="20" width="13" height="10" rx="2" transform="rotate(36 36 25)" fill="var(--j-ciel)" {...FIN} />
      <circle cx="79" cy="44" r="7" fill="var(--c-chaos)" {...FIN} />
      <circle cx="107" cy="80" r="5.5" fill="var(--j-ciel)" {...FIN} />
    </>
  );
}

const PROJECTILES: Record<ProjectileRoulette, () => ReactNode> = { tarte: Tarte, confettis: Confettis };
export const NOM_PROJECTILE: Record<ProjectileRoulette, string> = { tarte: "Tarte", confettis: "Confettis" };

export function DessinProjectile({ quoi, taille, className }: { quoi: ProjectileRoulette; taille?: number; className?: string }) {
  return <Svg taille={taille} className={className}>{PROJECTILES[quoi]()}</Svg>;
}

const imageDe = (quoi: GadgetRoulette) => `/mini-jeux/roulette-a-tartes/${quoi}.webp`;

/** Les images des gadgets sont en mémoire avant le premier tour : la ligne de boutons s’affiche d’un coup. */
export function prechargerGadgets(): void {
  for (const g of ["loupe", "serviette", "gouteur", "double_creme", "ficelle"] as const) new Image().src = imageDe(g);
}

/** Le même objet que sur la table, à la télé : un rendu de son modèle 3D. */
export function DessinGadget({ quoi, taille }: { quoi: GadgetRoulette; taille?: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- petite image fixe de public/, déjà à sa taille
  return <img className="rlt-dessin rlt-gadget-image" src={imageDe(quoi)} width={256} height={256} alt="" draggable={false} style={taille ? { width: taille, height: taille } : undefined} />;
}

/** Le canon à tartes, vu de côté, crème au bord. */
export function DessinCanon({ taille }: { taille?: number }) {
  return (
    <Svg taille={taille}>
      <g transform="rotate(-24 50 70)">
        <path d="M18 48 Q4 68 18 88 L88 92 V44Z" fill="var(--d-allee)" {...NUIT} />
        <path d="M34 47 V89" fill="none" stroke="var(--c-trait)" strokeWidth={6} />
        <rect x="84" y="38" width="17" height="60" rx="7" fill="var(--c-trait)" {...NUIT} />
        <path d="M99 44 Q114 42 111 56 Q120 66 110 76 Q114 92 99 90Z" fill="var(--c-lampe)" {...NUIT} />
      </g>
      <circle cx="42" cy="90" r="22" fill="var(--c-store)" {...NUIT} />
      <circle cx="42" cy="90" r="6" fill="var(--c-lampe)" {...FIN} />
    </Svg>
  );
}

/** La crème reçue : posée sur le front et le menton du pion, jamais devant ses yeux. */
export function Eclaboussure({ tartes }: { tartes: number }) {
  if (tartes < 1) return null;
  return (
    <Svg className="rlt-creme">
      <path d="M22 34 Q12 20 30 15 Q38 1 56 8 Q74 -1 84 13 Q104 14 98 32 Q92 40 84 33 Q80 46 72 34 Q60 42 52 33 Q46 48 40 35 Q30 42 22 34Z" fill="var(--c-lampe)" {...NUIT} />
      {tartes > 1 && <path d="M20 88 Q12 78 25 75 Q36 74 38 83 Q54 80 58 90 Q74 82 82 91 Q97 88 95 101 Q88 116 74 108 Q62 118 50 109 Q34 116 30 103 Q18 102 20 88Z" fill="var(--c-lampe)" {...NUIT} />}
      {tartes > 2 && <circle cx="58" cy="9" r="9" fill="var(--c-store)" {...NUIT} />}
    </Svg>
  );
}

const COEUR = "M12 21 C5 15.6 2 12.2 2 8.2 A5.2 5.2 0 0 1 12 6.4 A5.2 5.2 0 0 1 22 8.2 C22 12.2 19 15.6 12 21Z";

/** Les vies qui restent et celles perdues, lues d’un trait : « 2 vies sur 3 ». */
export function ViesTarte({ vies, viesMax, className = "" }: { vies: number; viesMax: number; className?: string }) {
  return (
    <span className={`rlt-vies ${className}`} role="img" aria-label={`${vies} ${vies > 1 ? "vies" : "vie"} sur ${viesMax}`}>
      {Array.from({ length: Math.max(vies, viesMax) }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" aria-hidden="true" className={i < vies ? "rlt-vies__pleine" : "rlt-vies__vide"}><path d={COEUR} /></svg>
      ))}
    </span>
  );
}
