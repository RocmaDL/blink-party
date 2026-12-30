// Dessins de « La roulette à tartes », communs au téléphone et à la vue de secours de la télé : projectiles, gadgets, vies.
// Aplats et contour nuit, comme les pions. Aucun jaune : il est au Blink.
import type { ReactNode } from "react";
import { ROULETTE_PARIS_POUR_REVENIR, type GadgetRoulette, type ProjectileRoulette } from "@blink/shared";
import { Icone, PionJoueur, type JoueurAffiche } from "../../composants";
import type { Regard } from "../../da";
import "./dessins-tartes.css";

const NUIT = { stroke: "var(--c-nuit)", strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const FIN = { ...NUIT, strokeWidth: 3.5 } as const;

/** Un dessin a la taille du texte autour de lui : `font-size` la règle. */
function Svg({ className = "", children }: { className?: string; children: ReactNode }) {
  return <svg className={`rlt-dessin ${className}`} viewBox="0 0 120 120" aria-hidden="true">{children}</svg>;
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
      <circle cx="79" cy="44" r="7" fill="var(--j-rose)" {...FIN} />
      <circle cx="107" cy="80" r="5.5" fill="var(--j-ciel)" {...FIN} />
    </>
  );
}

const PROJECTILES: Record<ProjectileRoulette, () => ReactNode> = { tarte: Tarte, confettis: Confettis };
export const NOM_PROJECTILE: Record<ProjectileRoulette, string> = { tarte: "Tarte", confettis: "Confettis" };

export const DessinProjectile = ({ quoi }: { quoi: ProjectileRoulette }) => <Svg>{PROJECTILES[quoi]()}</Svg>;

const imageDe = (quoi: GadgetRoulette) => `/mini-jeux/roulette-a-tartes/${quoi}.webp`;

/** Les images des gadgets sont en mémoire avant le premier tour : la ligne de boutons s’affiche d’un coup. */
export function prechargerGadgets(): void {
  for (const g of ["loupe", "serviette", "gouteur", "double_creme", "ficelle"] as const) new Image().src = imageDe(g);
}

/** Le même objet que sur la table, à la télé : un rendu de son modèle 3D. */
export function DessinGadget({ quoi }: { quoi: GadgetRoulette }) {
  // eslint-disable-next-line @next/next/no-img-element -- petite image fixe de public/, déjà à sa taille
  return <img className="rlt-dessin rlt-gadget-image" src={imageDe(quoi)} width={256} height={256} alt="" draggable={false} />;
}

/** Le canon à tartes, vu de côté, crème au bord. `visee` : l’angle du fût, en degrés, 0 à l’horizontale et −90 vers le haut. */
export function DessinCanon({ visee = -24 }: { visee?: number }) {
  return (
    <Svg>
      <g className="rlt-fut" style={{ transform: `rotate(${visee}deg)` }}>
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

/** Une bordure de crème pochée à la douille : `n` bosses autour d’un cercle. */
function douille(x: number, y: number, r: number, n: number): string {
  const b = (1.15 * r * Math.sin(Math.PI / n)).toFixed(1);
  const point = (i: number) => `${(x + r * Math.cos((2 * Math.PI * i) / n)).toFixed(1)} ${(y + r * Math.sin((2 * Math.PI * i) / n)).toFixed(1)}`;
  return `M${point(0)}${Array.from({ length: n }, (_, i) => `A${b} ${b} 0 0 1 ${point(i + 1)}`).join("")}Z`;
}

/** Le même canon, vu par sa cible : la gueule droit sur elle, ourlée de crème. */
export function DessinGueule() {
  return (
    <Svg>
      <path d="M4 44Q4 34 12 34T20 44V104Q20 114 12 114T4 104ZM100 44Q100 34 108 34T116 44V104Q116 114 108 114T100 104Z" fill="var(--c-store)" {...FIN} />
      <circle cx="60" cy="60" r="47" fill="var(--d-allee)" {...FIN} />
      <path d={douille(60, 60, 38, 11)} fill="var(--c-lampe)" {...FIN} />
      <path d="M38 88Q34 88 34 96T40 104T45 96L46 86ZM76 88L77 98Q78 107 84 106T89 96L86 82Z" fill="var(--c-lampe)" {...FIN} />
      <circle cx="60" cy="60" r="32" fill="var(--c-lampe)" />
      <circle cx="60" cy="60" r="29" fill="var(--c-nuit)" />
    </Svg>
  );
}

/** Où la crème coule, de droite à gauche : le milieu de la coulure, sa longueur, sa demi-largeur. */
const COULURES = [[382, 74, 20], [330, 28, 18], [287, 128, 21], [236, 40, 19], [186, 22, 17], [139, 60, 20], [92, 142, 22], [40, 36, 19], [-4, 96, 21]] as const;
const NAPPE = `M420-20V120${COULURES.map(([x, l, w]) => `Q${x + w + 7} 96 ${x + w} 120C${x + w} ${120 + l * 0.6} ${x + w * 0.9} ${120 + l} ${x} ${120 + l}S${x - w} ${120 + l * 0.6} ${x - w} 120`).join("")}V-20Z`;

/** La tarte s’écrase sur l’écran : une nappe de crème qui coule du haut. */
export const Nappe = () => (
  <svg className="rlt-nappe" viewBox="0 0 390 270" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
    <path d={NAPPE} fill="var(--c-lampe)" {...NUIT} vectorEffect="non-scaling-stroke" />
  </svg>
);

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

/** La crème tombée au pied de qui en a pris : elle s’étale à chaque tarte. */
export const Flaque = ({ tartes }: { tartes: number }) => (
  <svg className="rlt-flaque" viewBox="0 0 240 48" style={{ transform: `scale(${tartes < 1 ? 0 : 0.8 + 0.08 * Math.min(tartes, 4)})` }} aria-hidden="true">
    <path d="M14 26Q4 12 34 12Q52 2 84 9Q116 1 150 8Q186 2 206 12Q238 12 228 27Q222 42 188 38Q160 48 122 41Q84 48 58 39Q22 41 14 26Z" fill="var(--c-lampe)" {...NUIT} />
  </svg>
);

/** Ficelé : deux tours de ficelle et un nœud, sous les yeux. */
const Ficelle = () => (
  <Svg className="rlt-creme">
    <path d="M22 82Q60 98 98 80M25 95Q60 109 94 93" fill="none" stroke="var(--c-nuit)" strokeWidth={12} strokeLinecap="round" />
    <path d="M22 82Q60 98 98 80M25 95Q60 109 94 93" fill="none" stroke="var(--c-store)" strokeWidth={5} strokeLinecap="round" />
    <path d="M60 90Q38 72 36 90T60 90Q82 72 84 90T60 90Z" fill="var(--c-store)" {...NUIT} />
  </Svg>
);

/** Perdu : ce qu’elle barre n’est pas sorti. */
export const Rature = () => (
  <Svg className="rlt-rature">
    <path d="M16 20 104 100M104 20 16 100" fill="none" stroke="var(--c-nuit)" strokeWidth={19} strokeLinecap="round" />
    <path d="M16 20 104 100M104 20 16 100" fill="none" stroke="var(--c-store)" strokeWidth={9} strokeLinecap="round" />
  </Svg>
);

/** Un joueur de la table : son pion, la crème qu’il a reçue, la ficelle qui l’attache. Sa taille : `--pion`, sur un parent. */
export function PionTarte({ joueur, tartes = 0, ficele = false, regard, delai, coche }: { joueur: JoueurAffiche; tartes?: number; ficele?: boolean; regard?: Regard; delai?: number; coche?: boolean }) {
  return (
    <span className="rlt-pion">
      <PionJoueur joueur={joueur} regard={regard} delai={delai} coche={coche} />
      <Eclaboussure tartes={tartes} />
      {ficele && <Ficelle />}
    </span>
  );
}

const COEUR = "M12 21 C5 15.6 2 12.2 2 8.2 A5.2 5.2 0 0 1 12 6.4 A5.2 5.2 0 0 1 22 8.2 C22 12.2 19 15.6 12 21Z";

/** Hors jeu : les paris justes de suite, et ceux qui manquent pour revenir. */
export const SerieParis = ({ serie }: { serie: number }) => (
  <span className="rlt-serie" role="img" aria-label={`${serie} ${serie > 1 ? "paris justes" : "pari juste"} sur ${ROULETTE_PARIS_POUR_REVENIR}`}>
    {Array.from({ length: ROULETTE_PARIS_POUR_REVENIR }, (_, i) => <i key={i} className={i >= serie ? undefined : "rlt-serie__fait"}>{i < serie && <Icone nom="coche" />}</i>)}
  </span>
);

/** Les vies qui restent et celles perdues, lues d’un trait : « 2 vies sur 3 ». */
export function ViesTarte({ vies, viesMax }: { vies: number; viesMax: number }) {
  return (
    <span className="rlt-vies" role="img" aria-label={`${vies} ${vies > 1 ? "vies" : "vie"} sur ${viesMax}`}>
      {Array.from({ length: Math.max(vies, viesMax) }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" aria-hidden="true" className={i < vies ? undefined : "rlt-vies__vide"}><path d={COEUR} /></svg>
      ))}
    </span>
  );
}
