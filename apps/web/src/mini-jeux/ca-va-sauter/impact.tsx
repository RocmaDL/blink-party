"use client";

// Les images d’impact : au moment où la bombe saute, l’écran n’est plus qu’un dessin à l’encre, noir et blanc, changé toutes les
// 84 ms (`IMPACTS`, logique.ts). Le procédé vient de l’animation japonaise : une silhouette, des traits qui filent vers le choc, puis le même
// en négatif. Tout est fixe et calculé une fois ; seule l’opacité change. Rien en mouvement réduit.

import type { CSSProperties } from "react";
import { AILERONS, OGIVE } from "./bombe";
import { IMPACT_MS, IMPACTS } from "./logique";

const NOIR = "var(--impact-noir)";
const BLANC = "var(--impact-blanc)";
const CENTRE = { x: 960, y: 490 };
const alea = (n: number): number => Math.abs(Math.sin(n * 91.7 + 4.3) * 24634.6) % 1;
const point = (a: number, r: number): string => `${(CENTRE.x + Math.cos(a) * r).toFixed(0)} ${(CENTRE.y + Math.sin(a) * r).toFixed(0)}`;

/** Des coups de pinceau qui filent vers le choc : larges au bord de l’image, en pointe vers le centre, jamais deux pareils. `pres`, `loin` : où s’arrêtent les pointes. */
function traits(nombre: number, pres: number, loin: number, large: number, graine: number): string {
  return Array.from({ length: nombre }, (_, i) => {
    const a = ((i + 0.8 * alea(graine + i)) / nombre) * 2 * Math.PI;
    const demi = (large / nombre) * (0.25 + 1.5 * alea(graine * 2 + i) ** 2);
    const r = pres + (loin - pres) * alea(graine * 3 + i);
    const coude = r + (1350 - r) * 0.45;
    // Le trait se casse à mi-chemin : une plume qui racle, pas une règle.
    return `M${point(a, r)}L${point(a + demi * 0.5, coude)} ${point(a + demi * 0.25, coude + 40)} ${point(a + demi, 1350)} ${point(a - demi, 1350)} ${point(a - demi * 0.6, coude + 90)}Z`;
  }).join("");
}

/** Une étoile de choc : des pointes longues et courtes, dans le désordre. */
function eclat(pointes: number, creux: number, long: number, graine: number): string {
  return `M${Array.from({ length: pointes * 2 }, (_, i) => point((i / pointes) * Math.PI + 0.09 * alea(graine + i), i % 2 ? creux * (0.8 + 0.4 * alea(graine * 2 + i)) : long * (0.45 + 0.75 * alea(graine * 3 + i) ** 1.5))).join("L")}Z`;
}

/** Les veines d’un œil exorbité : des éclairs qui partent du bord, vers la pupille. */
const veines = (nombre: number, graine: number) =>
  Array.from({ length: nombre }, (_, i) => {
    const a = ((i + 0.6 * alea(graine + i)) / nombre) * 2 * Math.PI;
    const fin = 300 - 190 * alea(graine * 2 + i);
    const vers = (angle: number, r: number) => `${(Math.cos(angle) * r).toFixed(0)} ${(Math.sin(angle) * r * 1.07).toFixed(0)}`;
    return `M${vers(a - 0.035, 308)}L${vers(a + 0.06, (308 + fin) / 2 + 16)} ${vers(a - 0.03, (308 + fin) / 2)} ${vers(a + 0.02, fin)} ${vers(a - 0.075, (308 + fin) / 2 - 6)} ${vers(a + 0.035, 308)}Z`;
  }).join("");

/** Des taches d’encre projetées. */
const taches = (nombre: number, graine: number) =>
  Array.from({ length: nombre }, (_, i) => {
    const a = alea(graine + i) * 2 * Math.PI;
    const r = 420 + 620 * alea(graine * 2 + i);
    const t = 5 + 26 * alea(graine * 3 + i) ** 3;
    return `M${point(a, r)}m${-t} 0a${t.toFixed(0)} ${(t * 0.7).toFixed(0)} 0 1 0 ${(2 * t).toFixed(0)} 0a${t.toFixed(0)} ${(t * 0.7).toFixed(0)} 0 1 0 ${(-2 * t).toFixed(0)} 0Z`;
  }).join("");

const DESSINS = {
  rayons: traits(74, 330, 620, 5.6, 3),
  rayonsFins: traits(130, 420, 900, 3.4, 11),
  rayonsLourds: traits(38, 560, 900, 5.2, 23),
  etoile: eclat(17, 330, 760, 7),
  grandeEtoile: eclat(23, 430, 1500, 31),
  coeur: eclat(21, 95, 560, 47),
  veines: veines(26, 9),
  taches: taches(46, 5),
};
/** Les fentes par où tout va partir, sur la silhouette. */
const FENTES = "M210 20 236 96 186 150 232 214M96 250 150 236 176 262M324 200 276 212 262 176M232 214 214 258";

/** L’ogive en une seule couleur, yeux écarquillés et pancarte arrachée. */
function Silhouette({ encre, vide, taille, penche }: { encre: string; vide: string; taille: number; penche: number }) {
  return (
    <g transform={`translate(${CENTRE.x} ${CENTRE.y}) rotate(${penche}) scale(${taille}) translate(-210 -215)`} strokeLinejoin="round" strokeLinecap="round">
      {AILERONS.map((a) => <path key={a.classe} d={a.d} fill={encre} />)}
      <path d={OGIVE} fill={encre} stroke={vide} strokeWidth="7" />
      <path d={FENTES} fill="none" stroke={vide} strokeWidth="9" />
      <circle cx="166" cy="180" r="37" fill={vide} />
      <circle cx="254" cy="180" r="37" fill={vide} />
      <circle cx="166" cy="180" r="7" fill={encre} />
      <circle cx="254" cy="180" r="7" fill={encre} />
      <path d="M150 292Q210 238 270 292 282 356 210 362 138 356 150 292Z" fill={vide} />
      <path d="M160 288 176 316 190 280 206 312 220 278 236 312 250 282 262 306 266 290M158 330 176 312 192 344 210 318 228 346 246 314 262 334" fill="none" stroke={encre} strokeWidth="7" />
    </g>
  );
}

/** Très gros plan : deux yeux ronds comme des soucoupes, griffonnés, et la fente qui passe entre eux. */
function GrosPlan({ encre, vide }: { encre: string; vide: string }) {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d={DESSINS.rayonsLourds} fill={encre} />
      {[[560, 560, -8], [1360, 540, 9]].map(([x, y, penche]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${penche})`}>
          <ellipse rx="318" ry="342" fill={encre} />
          <ellipse rx="300" ry="322" cx="7" cy="-5" fill="none" stroke={vide} strokeWidth="7" />
          <path d={DESSINS.veines} fill={vide} />
          <circle r="30" fill={vide} />
          <path d="M-70-6A72 76 0 0 1 66-20M-88 24A92 92 0 0 0 84 34M-52 58A78 74 0 0 0 58 52" fill="none" stroke={vide} strokeWidth="10" />
        </g>
      ))}
      <path d="M250 120 760 226M286 66 716 172M1180 226 1690 96M1228 168 1650 48" stroke={encre} strokeWidth="38" />
      <path d="M960-20 1010 170 916 330 1004 520 912 730 990 900 950 1100" fill="none" stroke={encre} strokeWidth="30" />
      <path d="M1010 170 1090 210M916 330 836 372M1004 520 1080 566M912 730 838 760" fill="none" stroke={encre} strokeWidth="16" />
    </g>
  );
}

function Dessin({ rang, encre, vide }: { rang: number; encre: string; vide: string }) {
  if (rang === 0) return <><path d={DESSINS.rayons} fill={encre} /><path d={DESSINS.taches} fill={encre} /><Silhouette encre={encre} vide={vide} taille={1.35} penche={-7} /></>;
  if (rang === 1) return <><path d={DESSINS.rayonsFins} fill={encre} /><path d={DESSINS.etoile} fill="none" stroke={encre} strokeWidth="26" strokeLinejoin="miter" /><Silhouette encre={encre} vide={vide} taille={1.75} penche={9} /></>;
  if (rang === 2) return <GrosPlan encre={encre} vide={vide} />;
  // La dernière est presque blanche : la bombe n’est plus là, et la boule de feu peut naître dedans sans un éclair de plus.
  return <><path d={DESSINS.grandeEtoile} fill="none" stroke={encre} strokeWidth="34" strokeLinejoin="miter" /><path d={DESSINS.coeur} fill={encre} /><path d={DESSINS.taches} fill={encre} /></>;
}

/** Posées dès l’image figée, invisibles : la télé les prépare pendant que rien ne bouge. */
export function TeleImpacts() {
  return (
    <div className="cvs-tele-impacts" aria-hidden="true">
      {IMPACTS.map((fond, i) => {
        const [papier, encre] = fond === "blanc" ? [BLANC, NOIR] : [NOIR, BLANC];
        return (
          <svg key={i} viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" style={{ ["--quand" as string]: `${i * IMPACT_MS}ms`, ["--image" as string]: `${IMPACT_MS}ms` } as CSSProperties}>
            <rect x="-400" y="-400" width="2720" height="1880" fill={papier} />
            <Dessin rang={i} encre={encre} vide={papier} />
          </svg>
        );
      })}
    </div>
  );
}
