// La bombe : une petite ronde inquiète qui tient sa pancarte et suit des yeux celui qui l’a. À l’alerte, elle devient une ogive
// de dessin animé, trèfle radioactif sur le nez. Dessins propres à Blink Party, 420 × 420 ; la pancarte est toujours à la même place.
import type { Palier } from "./logique";

const NUIT = "var(--c-nuit)";

/** Les yeux de chaque palier : de tranquille à terrifié. */
const YEUX: Record<Palier, { rx: number; ry: number; pupille: number }> = {
  calme: { rx: 31, ry: 35, pupille: 14 },
  inquiet: { rx: 33, ry: 38, pupille: 12 },
  alerte: { rx: 34, ry: 38, pupille: 10 },
  panique: { rx: 39, ry: 43, pupille: 7 },
};

/** Une pale du trèfle : 60 degrés, entre deux rayons. */
function pale(milieu: number, dedans: number, dehors: number): string {
  const p = (r: number, deg: number) => `${(Math.cos((deg * Math.PI) / 180) * r).toFixed(1)} ${(Math.sin((deg * Math.PI) / 180) * r).toFixed(1)}`;
  return `M${p(dedans, milieu - 30)}L${p(dehors, milieu - 30)}A${dehors} ${dehors} 0 0 1 ${p(dehors, milieu + 30)}L${p(dedans, milieu + 30)}A${dedans} ${dedans} 0 0 0 ${p(dedans, milieu - 30)}Z`;
}
const PALES = [-150, -30, 90].map((a) => pale(a, 8, 24)).join("");

/** Le trèfle radioactif, dans un disque ambre : le jaune reste au Blink. */
export function Trefle({ x = 0, y = 0, taille = 1 }: { x?: number; y?: number; taille?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${taille})`}>
      <circle r="31" fill="var(--d-ambre)" stroke={NUIT} strokeWidth="7" />
      <path d={PALES} fill={NUIT} />
      <circle r="5" fill={NUIT} />
    </g>
  );
}

function Visage({ y, angle, palier }: { y: number; angle: number | null; palier: Palier }) {
  const a = ((angle ?? 0) * Math.PI) / 180;
  const oeil = YEUX[palier];
  if (angle === null) return <path d={`M138 ${y + 8}q24 20 48 0M234 ${y + 8}q24 20 48 0`} fill="none" stroke={NUIT} strokeWidth="9" />;
  return (
    <>
      <ellipse cx="164" cy={y} rx={oeil.rx} ry={oeil.ry} fill="var(--c-lampe)" stroke={NUIT} strokeWidth="8" />
      <ellipse cx="256" cy={y} rx={oeil.rx} ry={oeil.ry} fill="var(--c-lampe)" stroke={NUIT} strokeWidth="8" />
      <g className="cvs-bombe__regard" style={{ transform: `translate(${(Math.sin(a) * 13).toFixed(1)}px, ${(-Math.cos(a) * 14).toFixed(1)}px)` }}>
        <circle cx="164" cy={y} r={oeil.pupille} fill={NUIT} />
        <circle cx="256" cy={y} r={oeil.pupille} fill={NUIT} />
      </g>
      {palier !== "calme" && <path d={palier === "panique" ? `M136 ${y - 48} 180 ${y - 64}M284 ${y - 48} 240 ${y - 64}` : `M130 ${y - 44} 176 ${y - 58}M290 ${y - 44} 244 ${y - 58}`} fill="none" stroke={NUIT} strokeWidth="11" />}
      {palier !== "calme" && (
        <path className="cvs-bombe__sueur" d={`M96 ${y - 46}c-8 14-12 21-12 28a12 12 0 0 0 24 0c0-7-4-14-12-28Z`} fill="var(--j-ciel)" stroke={NUIT} strokeWidth="5" />
      )}
    </>
  );
}

/** La pancarte et les deux mains qui la tiennent. Les lettres se posent dessus, en texte. */
function Pancarte() {
  return (
    <>
      <rect x="16" y="220" width="388" height="146" rx="22" fill="var(--c-lampe)" stroke={NUIT} strokeWidth="9" />
      <ellipse cx="18" cy="296" rx="20" ry="25" fill="var(--c-store)" stroke={NUIT} strokeWidth="8" />
      <ellipse cx="402" cy="296" rx="20" ry="25" fill="var(--c-store)" stroke={NUIT} strokeWidth="8" />
    </>
  );
}

/** La mèche ne dit rien du temps qui reste : elle a toujours la même longueur. Seule la flamme s’excite. */
function MecheAllumee() {
  return (
    <>
      <path d="M210 58C210 38 226 34 220 16" fill="none" stroke={NUIT} strokeWidth="24" />
      <path d="M210 58C210 38 226 34 220 16" fill="none" stroke="var(--d-ambre)" strokeWidth="11" />
      <g transform="translate(220 10)">
        <g className="cvs-flamme">
          <path d="M0 16C-22 16-26-6-12-20-9-12-4-12-3-20-3-32 4-40 10-46 10-32 26-24 24-4 23 9 13 16 0 16Z" fill="var(--c-cueillette)" stroke={NUIT} strokeWidth="6" />
          <path d="M1 9C-9 9-11-1-4-9 0-4 5-8 6-16 14-8 15 9 1 9Z" fill="var(--c-lampe)" />
        </g>
      </g>
    </>
  );
}

/** Le goulot et sa mèche. Au téléphone, il pousse en haut de la feuille : c’est elle, la bombe. */
export function Goulot({ allume = true }: { allume?: boolean }) {
  return (
    <>
      {allume && <MecheAllumee />}
      <rect x="168" y="50" width="84" height="54" rx="12" fill="var(--c-argent)" stroke={NUIT} strokeWidth="9" />
      <path d="M226 55v32" stroke="var(--c-argent-fonce)" strokeWidth="14" />
    </>
  );
}

/** Elle se fend cran par cran, du haut vers la pancarte. Dessinées sous les yeux et la pancarte : tout reste lisible. */
const FENTES = [
  "M240 66 224 98 250 122 236 150",
  "M300 236 290 206 310 182 292 152M290 206 268 218",
  "M108 224 126 198 108 170 130 142 120 122M126 198 148 214",
  "M176 62 190 96 164 118 184 140M250 122 278 126",
  "M150 384 164 372M210 60 206 98 222 132 204 160 214 216M270 384 254 370",
] as const;

function Fentes({ nombre }: { nombre: number }) {
  const d = FENTES.slice(0, nombre).join("");
  return (
    <g fill="none">
      <path d={d} stroke={NUIT} strokeWidth="15" />
      <g className="cvs-bombe__feu">
        <path d={d} stroke="var(--c-cueillette)" strokeWidth="9" />
        <path d={d} stroke="var(--c-lampe)" strokeWidth="2.5" />
      </g>
    </g>
  );
}

const OGIVE = "M210 20C288 74 324 144 324 228V384H96V228C96 144 132 74 210 20Z";
const NEZ = "M210 20C256 52 286 89 304 132H116C134 89 164 52 210 20Z";

/** `angle` : vers qui elle regarde, en degrés, 0 vers le haut. `null` : elle dort. `fentes` : combien de fois elle s’est fendue. `spectre` : sa silhouette, pour l’image qui se dédouble. */
export function Bombe({ angle, palier = "calme", fentes = 0, spectre }: { angle: number | null; palier?: Palier; fentes?: number; spectre?: string }) {
  const ogive = palier === "alerte" || palier === "panique";
  if (spectre) {
    return (
      <svg className="cvs-bombe" viewBox="0 0 420 420" aria-hidden="true">
        <g fill="none" stroke={spectre} strokeWidth="12" strokeLinejoin="round">
          <path d={OGIVE} />
          <rect x="16" y="220" width="388" height="146" rx="22" />
        </g>
      </svg>
    );
  }
  return (
    <svg key={ogive ? "ogive" : "ronde"} className={ogive ? "cvs-bombe cvs-bombe--ogive" : "cvs-bombe"} viewBox="0 0 420 420" aria-hidden="true">
      <g strokeLinecap="round" strokeLinejoin="round">
        {ogive ? (
          <>
            <path d="M104 262 34 340 40 396 118 376ZM316 262 386 340 380 396 302 376Z" fill="var(--c-store)" stroke={NUIT} strokeWidth="9" />
            <path d="M150 384h120l14 22H136Z" fill={NUIT} />
            <path d={OGIVE} fill="var(--c-argent-fonce)" />
            <path d="M210 20C288 74 324 144 324 228V384H270C296 250 290 110 210 20Z" fill="var(--c-trait)" />
            <path d={NEZ} fill="var(--j-tomate)" stroke={NUIT} strokeWidth="9" />
            <path className="cvs-bombe__rouge" d={OGIVE} fill="var(--j-tomate)" />
            <path d={OGIVE} fill="none" stroke={NUIT} strokeWidth="9" />
            {fentes > 0 && <Fentes nombre={fentes} />}
            <Trefle x={210} y={92} taille={0.95} />
            <Visage y={180} angle={angle} palier={palier} />
          </>
        ) : (
          <>
            <ellipse cx="152" cy="388" rx="36" ry="17" fill={NUIT} />
            <ellipse cx="268" cy="388" rx="36" ry="17" fill={NUIT} />
            <Goulot allume={angle !== null} />
            <circle cx="210" cy="232" r="152" fill="var(--c-store)" />
            <path d="M292 104a152 152 0 1 1-226 178 170 170 0 0 0 226-178Z" fill="var(--d-braise)" />
            <circle className="cvs-bombe__rouge" cx="210" cy="232" r="152" fill="var(--j-tomate)" />
            <circle cx="210" cy="232" r="152" fill="none" stroke={NUIT} strokeWidth="9" />
            {fentes > 0 && <Fentes nombre={fentes} />}
            <ellipse cx="122" cy="142" rx="25" ry="13" transform="rotate(-42 122 142)" fill="var(--c-anneau-rouge)" />
            <Visage y={164} angle={angle} palier={palier} />
          </>
        )}
        <Pancarte />
      </g>
    </svg>
  );
}
