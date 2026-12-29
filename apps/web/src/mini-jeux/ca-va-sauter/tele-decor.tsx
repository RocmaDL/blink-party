"use client";

// Le décor qui devient fou, palier après palier : lueur, collines, silos et missiles en ombre, bandes de chantier, fausse alerte
// générale, horloge de l’apocalypse, compteur Geiger, fissures. Et après : les cendres et la vitre fendue. L’explosion est dans explosion.tsx.
// Tout est dessiné pour Blink Party, en aplats : aucune ville, aucune victime, aucune image réelle.

import { useEffect, useRef } from "react";
import { Trefle } from "./bombe";
import { aiguilleGeiger, aiguilleMinuit, essaim, type Palier } from "./logique";

const NUIT = "var(--c-nuit)";
const OMBRE = "var(--c-rue)";

/** Décor pur, répété sans fin : posé par la feuille de style (`content`), rien à lire ni à entendre. */
const ALERTE = "ALERTE GÉNÉRALE     ÉVACUEZ LE CANAPÉ     CECI N’EST PAS UN EXERCICE     LÂCHEZ LES CHIPS     PAS DE PANIQUE     SI, PANIQUEZ     ";

/** Où attendent les silos sur la colline, la taille de chacun, et le retard de son missile. */
const SILOS = [[212, 0.95, 0], [560, 0.7, 900], [1352, 0.74, 450], [1700, 1, 1500]] as const;

/** L’écran qui craque, depuis les bords : jamais sur les lettres ni sur le mot. */
const FISSURES = [
  "M0 236 92 268 128 352 216 384 236 462M128 352 74 430 96 520M216 384 300 372",
  "M1920 196 1836 252 1812 338 1724 366 1700 452M1812 338 1868 418 1846 500M1724 366 1650 340",
  "M0 742 104 716 178 772 262 748M178 772 170 858 236 910",
  "M1920 800 1822 764 1760 812 1668 784M1760 812 1772 896",
  "M610 1080 640 1004 596 948 652 900M1306 1080 1282 1010 1330 962 1290 906",
].join("");

/** Des yeux qui s’ouvrent dans le noir, tout autour : place, taille, tension à partir de laquelle ils regardent, retard du clignement. */
const REGARDS = [
  [96, 640, 1, 0.58, 0], [1812, 600, 0.9, 0.62, 1.7], [330, 812, 0.7, 0.66, 3.1], [1570, 806, 0.75, 0.7, 0.9], [66, 236, 0.8, 0.74, 2.4],
  [1846, 250, 1.1, 0.78, 3.6], [700, 852, 0.6, 0.82, 1.2], [1228, 846, 0.65, 0.85, 2.9], [210, 430, 0.7, 0.88, 0.5], [1704, 420, 0.7, 0.91, 2.1],
  [520, 180, 0.6, 0.94, 1.4], [1420, 172, 0.6, 0.97, 3.3],
] as const;

/** Le sourire de l’ombre : des dents de scie posées sur un arc, de part et d’autre du mot. */
const GUEULE = Array.from({ length: 19 }, (_, i) => {
  const x = 440 + (i * 1040) / 18;
  return `${i ? "L" : "M"}${x.toFixed(0)} ${(752 + 82 * (1 - ((x - 960) / 520) ** 2) + (i % 2 ? 34 : -26)).toFixed(0)}`;
}).join("");

function Regards({ tension }: { tension: number }) {
  return (
    <svg className="cvs-tele-regards" viewBox="0 0 1920 1080">
      {REGARDS.filter(([, , , des]) => tension >= des).map(([x, y, taille, , retard]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${taille})`}>
          <g className="cvs-tele-regard" style={{ animationDelay: `0ms, ${retard}s` }}>
            <path d="M-54 6Q-30-26-8 8-30 20-54 6ZM54 6Q30-26 8 8 30 20 54 6Z" fill="var(--c-lampe)" />
            <circle cx="-28" cy="3" r="6" fill={OMBRE} /><circle cx="28" cy="3" r="6" fill={OMBRE} />
          </g>
        </g>
      ))}
    </svg>
  );
}

/** Derrière tout le monde. `vers` : de −1 à 1, où se trouve celui que la bête regarde. */
export function TeleDecor({ palier, tension, vers }: { palier: Palier; tension: number; vers: number }) {
  const grave = palier === "alerte" || palier === "panique";
  const panique = palier === "panique";
  return (
    <div className="cvs-tele-fond" aria-hidden="true">
      <i className="cvs-tele-nuit" />
      <i className="cvs-tele-lueur" />
      {panique && <i className="cvs-tele-gyrophare" />}
      {/* L’ombre de la bombe se dresse derrière la colline, et finit par regarder tout le monde. */}
      {grave && (
        <svg className="cvs-tele-ombre" viewBox="0 0 1920 1080">
          <path d="M960-20C1300 90 1500 330 1530 700L1700 1300H220L390 700C420 330 620 90 960-20Z" fill={OMBRE} />
          <path className="cvs-tele-ombre__yeux" d="M500 372Q610 356 728 462 590 520 500 372ZM1420 372Q1310 356 1192 462 1330 520 1420 372Z" fill="var(--j-tomate)" />
          <g className="cvs-tele-ombre__pupilles" style={{ transform: `translateX(${Math.round(34 * vers)}px)` }}><path className="cvs-tele-ombre__yeux" d="M616 420a34 34 0 1 0 1 0ZM1304 420a34 34 0 1 0 1 0Z" fill={OMBRE} /></g>
          <path className="cvs-tele-ombre__gueule" d={GUEULE} fill="none" stroke="var(--j-tomate)" strokeWidth="17" strokeLinejoin="miter" strokeMiterlimit="8" />
        </svg>
      )}
      <svg className="cvs-tele-paysage" viewBox="0 0 1920 1080">
        {panique && SILOS.map(([x, taille, retard]) => (
          <g key={x} transform={`translate(${x} 930) scale(${taille})`}>
            <g className="cvs-tele-missile" style={{ animationDelay: `${retard}ms` }}>
              <path d="M-30-150Q-44-60 0 20 44-60 30-150Z" fill="var(--c-store)" />
              <path d="M-15-150Q-22-90 0-40 22-90 15-150Z" fill="var(--c-cueillette)" />
              <path d="M0-520C34-484 44-446 44-404V-200L74-140H-74L-44-200V-404C-44-446-34-484 0-520Z" fill={OMBRE} stroke="var(--c-trait)" strokeWidth="6" strokeLinejoin="round" />
              <path d="M-44-392H44" stroke="var(--c-trait)" strokeWidth="6" />
              <Trefle y={-316} taille={0.8} />
            </g>
          </g>
        ))}
        <path d="M0 938C220 880 420 934 700 912S1250 872 1500 912 1800 900 1920 924V1080H0Z" fill={OMBRE} />
        {grave && SILOS.map(([x, taille]) => (
          <g key={x} transform={`translate(${x} 936) scale(${taille})`}>
            <path d="M-96 8-78-22H78L96 8Z" fill={NUIT} stroke="var(--c-trait)" strokeWidth="5" strokeLinejoin="round" />
            {!panique && <path d="M-74-26A74 40 0 0 1 74-26Z" fill="var(--c-releve)" stroke="var(--c-trait)" strokeWidth="5" strokeLinejoin="round" />}
          </g>
        ))}
      </svg>
      {grave && <Regards tension={tension} />}
      <i className="cvs-tele-bord" />
      {panique && (
        <svg className="cvs-tele-fissures" viewBox="0 0 1920 1080" fill="none" strokeLinejoin="round" strokeLinecap="round">
          <path d={FISSURES} stroke={OMBRE} strokeWidth="14" />
          <path d={FISSURES} stroke="var(--c-brume)" strokeWidth="4" />
        </svg>
      )}
      {grave && <i className="cvs-tele-bande"><i /></i>}
      {grave && !panique && <i className="cvs-tele-bande cvs-tele-bande--bas"><i /></i>}
    </div>
  );
}

// ---------- La bête ----------

/** Une rangée de crocs : un peu crochus, plus longs vers le milieu. `sens` : 1 vers le bas, −1 vers le haut. */
function crocs(base: number, longueur: number, decale: number, sens: 1 | -1): string {
  const large = 172;
  let d = `M-300 ${base - sens * 900}V${base}`;
  for (let x = -300 + decale; x < 2220; x += large) {
    const pointe = base + sens * longueur * (0.72 + 0.28 * Math.cos(((x + large / 2 - 960) / 1100) * (Math.PI / 2)) + (Math.round(x / large) % 3 ? 0 : 0.12));
    d += `L${x + 12} ${base}Q${x + 20} ${(base + pointe) / 2} ${x + large / 2} ${pointe.toFixed(0)} ${x + large - 20} ${(base + pointe) / 2} ${x + large - 12} ${base}`;
  }
  return `${d}L2300 ${base}V${base - sens * 900}Z`;
}
const CROCS = { haut: crocs(250, 330, 0, 1), bas: crocs(860, 330, 86, -1) };

/** Deux yeux qui avancent dans le noir, puis une gueule qui claque sur l’écran. Cachée : la fausse fin l’anime (pouls.tsx). */
export function TeleGueule() {
  return (
    <>
      <svg className="cvs-tele-guet" viewBox="0 0 1920 1080" aria-hidden="true">
        <path d="M300 300Q520 268 742 474 470 590 300 300ZM1620 300Q1400 268 1178 474 1450 590 1620 300Z" fill="var(--j-tomate)" />
        <path d="M540 352Q588 420 556 500 512 430 540 352ZM1380 352Q1332 420 1364 500 1408 430 1380 352Z" fill={OMBRE} />
      </svg>
      {(["haut", "bas"] as const).map((cote) => (
        <svg key={cote} className={cote === "haut" ? "cvs-tele-gueule cvs-tele-machoire--haut" : "cvs-tele-gueule cvs-tele-machoire--bas"} viewBox="0 0 1920 1080" strokeLinejoin="round" aria-hidden="true">
          <path d={CROCS[cote]} fill="var(--c-lampe)" stroke={OMBRE} strokeWidth="16" />
          {/* La gencive cache la racine des crocs. */}
          <path d={cote === "haut" ? "M-300-700H2300V236Q960 316-300 236Z" : "M-300 1800H2300V874Q960 794-300 874Z"} fill={OMBRE} stroke="var(--j-tomate)" strokeWidth="10" />
        </svg>
      ))}
    </>
  );
}

const MOUCHES = 110;
/** Le petit canvas de l’essaim, à demi-définition : il se déplace, au lieu de couvrir tout l’écran. */
const ESSAIM = { large: 300, haut: 200 };

/** Un essaim qui tourne autour de celui qui tient la bombe, et le suit d’un joueur à l’autre. Rien en mouvement réduit. */
export function TeleEssaim({ tension, x, y }: { tension: number; x: number; y: number }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const cible = useRef({ tension, x, y });
  useEffect(() => {
    cible.current = { tension, x, y };
  }, [tension, x, y]);
  useEffect(() => {
    const el = toile.current;
    const c = el?.getContext("2d");
    if (!el || !c || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const style = getComputedStyle(el);
    const [corps, aile] = ["--c-rue", "--c-lampe"].map((n) => style.getPropertyValue(n).trim()) as [string, string];
    const nuee = Array.from({ length: MOUCHES }, () => ({ angle: Math.random() * 6.28, rayon: 34 + Math.random() * 72, tour: (2.4 + Math.random() * 3.6) * (Math.random() < 0.5 ? -1 : 1), phase: Math.random() * 6.28, taille: 2.4 + Math.random() * 2 }));
    const lieu = { x: cible.current.x, y: cible.current.y };
    let id = 0;
    let avant = performance.now();
    const image = (t: number) => {
      const dt = Math.min(0.05, Math.max(0, (t - avant) / 1000));
      avant = t;
      const part = essaim(cible.current.tension);
      const suit = 1 - Math.exp(-dt * 3.4);
      lieu.x += (cible.current.x - lieu.x) * suit;
      lieu.y += (cible.current.y - lieu.y) * suit;
      el.style.transform = `translate(${lieu.x.toFixed(1)}px, ${(lieu.y - 40).toFixed(1)}px)`;
      c.clearRect(0, 0, ESSAIM.large, ESSAIM.haut);
      const places = nuee.slice(0, Math.round(MOUCHES * part)).map((m) => {
        m.angle += m.tour * dt * (0.7 + 0.9 * part);
        const r = m.rayon * (1 + 0.32 * Math.sin(t / 310 + m.phase));
        return [ESSAIM.large / 2 + Math.cos(m.angle) * r + Math.sin(t / 90 + m.phase) * 4, ESSAIM.haut / 2 + 15 + Math.sin(m.angle) * r * 0.66 + Math.cos(t / 70 + m.phase) * 4, m.taille] as const;
      });
      // Les ailes, pâles, battent une image sur deux ; le corps reste noir.
      const temps = Math.floor(t / 33);
      c.globalAlpha = 0.55;
      c.fillStyle = aile;
      places.forEach(([x0, y0, n], i) => (i + temps) % 2 && c.fillRect(x0 - n, y0 - 1, n * 3, 1.2));
      c.globalAlpha = 1;
      c.fillStyle = corps;
      places.forEach(([x0, y0, n]) => c.fillRect(x0, y0, n, n));
      id = requestAnimationFrame(image);
    };
    id = requestAnimationFrame(image);
    return () => cancelAnimationFrame(id);
  }, []);
  return <canvas ref={toile} className="cvs-tele-essaim" width={ESSAIM.large} height={ESSAIM.haut} aria-hidden="true" />;
}

/** Le ruban de la fausse alerte générale, tout en bas. Hors de la caméra : le zoom le couperait. */
export const TeleAlerte = () => <div className="cvs-tele-alerte" aria-hidden="true"><i data-texte={ALERTE} /></div>;

/** Dans les coins du bas : l’horloge de l’apocalypse et le compteur Geiger. Ils montrent la tension, jamais l’heure. */
export function TeleInstruments({ tension }: { tension: number }) {
  return (
    <div className="cvs-tele-instruments" aria-hidden="true">
      <svg className="cvs-tele-cadran" viewBox="-100 -100 200 200">
        <circle r="88" fill="var(--c-lampe)" stroke={NUIT} strokeWidth="11" />
        <path d="M0 0-41.5-71.9A83 83 0 0 1 0-83Z" fill="var(--c-store)" />
        {Array.from({ length: 12 }, (_, i) => <path key={i} d="M0-78V-66" transform={`rotate(${i * 30})`} stroke={NUIT} strokeWidth={i % 3 ? 5 : 10} strokeLinecap="round" />)}
        <path d="M0 0V-42" transform="rotate(-6)" stroke={NUIT} strokeWidth="12" strokeLinecap="round" />
        <g className="cvs-tele-aiguillage" style={{ transform: `rotate(${aiguilleMinuit(tension)}deg)` }}><path d="M0 12V-68" stroke="var(--j-tomate)" strokeWidth="9" strokeLinecap="round" /></g>
        <circle r="9" fill={NUIT} />
      </svg>
      <svg className="cvs-tele-geiger" viewBox="0 0 220 190">
        <path d="M70 24V8h80v16" fill="none" stroke={NUIT} strokeWidth="10" strokeLinejoin="round" />
        <rect x="6" y="22" width="208" height="162" rx="20" fill="var(--c-argent-fonce)" stroke={NUIT} strokeWidth="10" />
        <path d="M26 124A84 84 0 0 1 194 124Z" fill="var(--c-lampe)" stroke={NUIT} strokeWidth="7" strokeLinejoin="round" />
        <path d="M152 63A84 84 0 0 1 190 120H166A60 60 0 0 0 138 81Z" fill="var(--c-store)" />
        <g className="cvs-tele-aiguillage" style={{ transform: `translate(110px, 120px) rotate(${aiguilleGeiger(tension)}deg)` }}>
          <path className="cvs-tele-affolee" d="M0 4V-70" stroke={NUIT} strokeWidth="8" strokeLinecap="round" />
        </g>
        <circle cx="110" cy="122" r="10" fill={NUIT} />
        <Trefle x={44} y={154} taille={0.5} />
        <path d="M84 154h104" stroke={NUIT} strokeWidth="9" strokeLinecap="round" strokeDasharray="1 20" />
      </svg>
    </div>
  );
}

// ---------- Après l’explosion ----------

/**
 * Un choc dans la vitre : un cœur en miettes, puis des fentes qui filent en ligne brisée et se dédoublent. Pas d’anneau régulier,
 * sinon on croit voir une toile d’araignée. Toujours le même dessin.
 */
function choc(cx: number, cy: number, branches: number, portee: number, graine: number): { fentes: string; eclats: string } {
  const alea = (n: number) => Math.abs(Math.sin(n * 127.1 + graine * 311.7) * 43758.5) % 1;
  const point = (a: number, r: number) => `${(cx + Math.cos(a) * r).toFixed(0)} ${(cy + Math.sin(a) * r).toFixed(0)}`;
  const fentes: string[] = [];
  const eclats: string[] = [];
  let a = alea(99) * 6;
  for (let b = 0; b < branches; b++) {
    a += ((0.45 + 1.1 * alea(b)) * 2 * Math.PI) / branches;
    const loin = portee * (b % 3 === 0 ? 1 : 0.32 + 0.4 * alea(b * 3));
    const [r1, r2] = [loin * (0.2 + 0.12 * alea(b * 5)), loin * (0.5 + 0.15 * alea(b * 7))];
    const [a1, a2, a3] = [a + (alea(b * 11) - 0.5) * 0.3, a + (alea(b * 13) - 0.5) * 0.24, a + (alea(b * 17) - 0.5) * 0.2];
    fentes.push(`M${point(a, 10)}L${point(a1, r1)} ${point(a2, r2)} ${point(a3, loin)}`);
    if (b % 2 === 0) fentes.push(`M${point(a2, r2)}L${point(a2 + 0.2 + 0.16 * alea(b * 19), r2 + loin * 0.2)} ${point(a2 + 0.24, r2 + loin * 0.36)}`);
    if (alea(b * 23) > 0.35) eclats.push(`M${point(a, 8)}L${point(a1, r1)} ${point(a1 + 0.22 + 0.2 * alea(b * 29), r1 * (0.6 + 0.5 * alea(b * 31)))}Z`);
  }
  return { fentes: fentes.join(""), eclats: eclats.join("") };
}
const VITRE = [choc(330, 262, 17, 640, 1), choc(1668, 716, 14, 520, 2), choc(1700, 170, 13, 430, 3), choc(210, 850, 13, 430, 4), choc(1180, 1010, 11, 380, 5), choc(70, 520, 12, 400, 6), choc(960, 90, 11, 340, 7)];

/** L’écran de la télé a pris le choc, et il reste fendu : `nombre` impacts, un de plus à chaque explosion. `use` : ceux des bombes d’avant, derrière la bombe. */
export function TeleVerre({ nombre, use = false }: { nombre: number; use?: boolean }) {
  return (
    <svg className={use ? "cvs-tele-verre cvs-tele-verre--use" : "cvs-tele-verre"} viewBox="0 0 1920 1080" fill="none" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {VITRE.slice(0, nombre).map(({ fentes, eclats }) => (
        <g key={fentes}>
          <path d={eclats} fill="var(--c-lampe)" fillOpacity="0.55" stroke={NUIT} strokeWidth="3" />
          <path d={fentes} stroke={NUIT} strokeWidth="7" />
          <path d={fentes} stroke="var(--c-lampe)" strokeWidth="2.5" />
        </g>
      ))}
    </svg>
  );
}

// ---------- Les particules : un seul canvas ----------

const NOMBRE = { braises: 34, cendres: 64 } as const;
/** À demi-définition : une braise de 6 px n’a pas besoin de mieux, et la puce graphique respire. */
const [LARGE, HAUT] = [960, 540];

/** Des braises qui montent, ou des cendres qui retombent, déjà partout quand l’éclair se dissipe. Rien en mouvement réduit. */
export function TeleParticules({ genre }: { genre: keyof typeof NOMBRE }) {
  const toile = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = toile.current;
    const c = el?.getContext("2d");
    if (!el || !c || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const style = getComputedStyle(el);
    const teintes = (genre === "braises" ? ["--c-cueillette", "--c-store", "--c-lampe"] : ["--c-argent-fonce", "--c-trait", "--c-cueillette", "--c-rue"]).map((n) => style.getPropertyValue(n).trim());
    const monte = genre === "braises";
    const grains = Array.from({ length: NOMBRE[genre] }, (_, i) => ({
      x: Math.random() * LARGE,
      y: HAUT * (monte ? 0.4 + Math.random() : Math.random() * 1.1 - 0.4),
      v: (monte ? -46 : 62) * (0.6 + Math.random() * 0.9),
      derive: 10 + Math.random() * 26,
      phase: Math.random() * 6.28,
      taille: 2 + Math.random() * (monte ? 2.5 : 4),
      teinte: teintes[i % teintes.length] as string,
    }));
    let id = 0;
    let avant = performance.now();
    const image = (t: number) => {
      const dt = Math.min(0.05, Math.max(0, (t - avant) / 1000));
      avant = t;
      c.clearRect(0, 0, LARGE, HAUT);
      for (const g of grains) {
        g.y += g.v * dt;
        if (monte ? g.y < -8 : g.y > HAUT + 8) {
          g.y = monte ? HAUT + 8 : -8;
          g.x = Math.random() * LARGE;
        }
        c.fillStyle = g.teinte;
        c.globalAlpha = monte ? Math.min(0.9, Math.max(0, g.y / (HAUT * 0.6))) : 0.85;
        c.fillRect(g.x + Math.sin(t / 700 + g.phase) * g.derive, g.y, g.taille, g.taille);
      }
      id = requestAnimationFrame(image);
    };
    id = requestAnimationFrame(image);
    return () => cancelAnimationFrame(id);
  }, [genre]);
  return <canvas ref={toile} className="cvs-tele-particules" width={LARGE} height={HAUT} aria-hidden="true" />;
}
