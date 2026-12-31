// La bombe : une petite ronde inquiète qui tient sa pancarte et suit des yeux celui qui l’a. À l’alerte, elle avale sa mèche, sa
// coque s’ouvre et l’ogive pousse dedans : les deux moitiés rouges deviennent ses ailerons, et le trèfle se plaque sur son nez. Dessins propres à Blink Party, 420 × 420 ; la pancarte est toujours à la même place.
import { estOgive, type Palier } from "./logique";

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

export const OGIVE = "M210 20C288 74 324 144 324 228V384H96V228C96 144 132 74 210 20Z";
const NEZ = "M210 20C256 52 286 89 304 132H116C134 89 164 52 210 20Z";
export const AILERONS = [
  { classe: "cvs-ogive__aileron cvs-ogive__aileron--gauche", d: "M104 262 34 340 40 396 118 376Z" },
  { classe: "cvs-ogive__aileron cvs-ogive__aileron--droite", d: "M316 262 386 340 380 396 302 376Z" },
] as const;

/** La coque de la ronde s’ouvre là : une couture en dents de scie, de haut en bas. */
const COUTURE = "M210 80 196 128 222 180 194 236 224 290 196 340 210 384";
const DENTS = "L196 340 224 290 194 236 222 180 196 128Z";
/** Ses deux moitiés, chacune avec son bout d’ombre. */
const COQUE = [
  { classe: "cvs-mue__coque--gauche", fond: `M210 80A152 152 0 0 0 210 384${DENTS}`, ombre: "M210 384A152 152 0 0 1 66 282A170 170 0 0 0 210 268Z" },
  { classe: "cvs-mue__coque--droite", fond: `M210 80A152 152 0 0 1 210 384${DENTS}`, ombre: "M292 104A152 152 0 0 1 210 384V268A170 170 0 0 0 292 104Z" },
] as const;
/** La vapeur qui fuse par la couture. */
const VAPEUR = [[120, 96], [300, 96], [70, 180], [350, 180]] as const;

/** La ronde, sans son visage : pieds, mèche, goulot, coque. */
function Ronde({ dort, inquiete }: { dort: boolean; inquiete: boolean }) {
  return (
    <>
      <ellipse cx="152" cy="388" rx="36" ry="17" fill={NUIT} />
      <ellipse cx="268" cy="388" rx="36" ry="17" fill={NUIT} />
      <Goulot allume={!dort} />
      <circle cx="210" cy="232" r="152" fill="var(--c-store)" />
      <path d="M292 104a152 152 0 1 1-226 178 170 170 0 0 0 226-178Z" fill="var(--d-braise)" />
      {/* Ce qu’elle cache se devine avant l’alerte : une couture, et du métal dessous. */}
      {inquiete && <path d={COUTURE} fill="none" stroke={NUIT} strokeWidth="13" />}
      {inquiete && <path d={COUTURE} fill="none" stroke="var(--c-argent)" strokeWidth="4" />}
      <circle className="cvs-bombe__rouge" cx="210" cy="232" r="152" fill="var(--j-tomate)" />
      <circle cx="210" cy="232" r="152" fill="none" stroke={NUIT} strokeWidth="9" />
      <ellipse cx="122" cy="142" rx="25" ry="13" transform="rotate(-42 122 142)" fill="var(--c-anneau-rouge)" />
    </>
  );
}

/** L’ogive, sans son visage. Chaque pièce a sa boîte : pendant la mue, elles arrivent l’une après l’autre. */
function Ogive() {
  return (
    <>
      {AILERONS.map((a) => <path key={a.classe} className={a.classe} d={a.d} fill="var(--c-store)" stroke={NUIT} strokeWidth="9" />)}
      <path className="cvs-ogive__tuyere" d="M150 384h120l14 22H136Z" fill={NUIT} />
      <g className="cvs-ogive__corps">
        <path d={OGIVE} fill="var(--c-argent-fonce)" />
        <path d="M210 20C288 74 324 144 324 228V384H270C296 250 290 110 210 20Z" fill="var(--c-trait)" />
        <path d={NEZ} fill="var(--j-tomate)" stroke={NUIT} strokeWidth="9" />
        <path className="cvs-bombe__rouge" d={OGIVE} fill="var(--j-tomate)" />
        <path d={OGIVE} fill="none" stroke={NUIT} strokeWidth="9" />
      </g>
    </>
  );
}

/** Ce qui reste de la ronde pendant qu’elle se change : tout finit invisible. */
function Depouille() {
  return (
    <g className="cvs-mue">
      <g className="cvs-mue__pieds">
        <ellipse cx="152" cy="388" rx="36" ry="17" fill={NUIT} />
        <ellipse cx="268" cy="388" rx="36" ry="17" fill={NUIT} />
      </g>
      <g className="cvs-mue__meche"><MecheAllumee /></g>
      <g className="cvs-mue__goulot"><Goulot allume={false} /></g>
      {COQUE.map((c) => (
        <g key={c.classe} className={c.classe}>
          <path d={c.fond} fill="var(--c-store)" />
          <path d={c.ombre} fill="var(--d-braise)" />
          <path d={c.fond} fill="none" stroke={NUIT} strokeWidth="9" />
        </g>
      ))}
      <g className="cvs-mue__lueur" fill="none">
        <path d={COUTURE} stroke="var(--c-cueillette)" strokeWidth="16" />
        <path d={COUTURE} stroke="var(--c-lampe)" strokeWidth="6" />
      </g>
      {VAPEUR.map(([x, y]) => <circle key={`${x}-${y}`} className="cvs-mue__vapeur" cx={x} cy={y} r="26" fill="var(--c-lampe)" />)}
    </g>
  );
}

interface PropsBombe {
  /** Vers qui elle regarde, en degrés, 0 vers le haut. `null` : elle dort. */
  angle: number | null;
  palier?: Palier;
  /** Combien de fois elle s’est fendue. */
  fentes?: number;
  /** On l’a vue passer de la ronde à l’ogive : elle se change sous nos yeux (`MUE_MS`). */
  mue?: boolean;
  /** Sa silhouette seule, dans cette couleur, pour l’image qui se dédouble. */
  spectre?: string;
}

/** Une seule bombe du début à la fin : son visage et sa pancarte ne quittent jamais l’écran, tout le reste se change autour d’eux. */
export function Bombe({ angle, palier = "calme", fentes = 0, mue = false, spectre }: PropsBombe) {
  const ogive = estOgive(palier);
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
    <svg className={mue ? "cvs-bombe cvs-bombe--mue" : "cvs-bombe"} viewBox="0 0 420 420" aria-hidden="true">
      <g strokeLinecap="round" strokeLinejoin="round">
        {mue && <circle className="cvs-mue__onde" cx="210" cy="210" r="190" fill="none" stroke="var(--c-lampe)" strokeWidth="14" />}
        {/* La pancarte n’est pas dedans : les lettres à lire ne bougent pas pendant qu’elle se tord. */}
        <g className="cvs-bombe__corps">
          {ogive ? <Ogive /> : <Ronde dort={angle === null} inquiete={palier === "inquiet"} />}
          {mue && <Depouille />}
          {fentes > 0 && <g className="cvs-bombe__fentes"><Fentes nombre={fentes} /></g>}
          {ogive && <g className="cvs-ogive__trefle"><Trefle x={210} y={92} taille={0.95} /></g>}
          <g className="cvs-bombe__visage"><Visage y={ogive ? 180 : 164} angle={angle} palier={palier} /></g>
        </g>
        <Pancarte />
      </g>
    </svg>
  );
}
