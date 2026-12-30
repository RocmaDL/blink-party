"use client";

// Le décor qui devient fou, palier après palier. Au calme, deux collines. Puis le sol monte et chauffe, de l’orange au rouge ; l’ombre de
// la bête se lève derrière la bombe, des missiles décollent, la vitre craque, des bandes de chantier courent au ras de l’écran. Sur la
// bombe : l’horloge de l’apocalypse et le compteur Geiger. L’explosion est dans explosion.tsx.
// Tout est dessiné pour Blink Party, en aplats : aucune ville, aucune victime, aucune image réelle.

import { useEffect, useRef, type RefObject } from "react";
import { Trefle } from "./bombe";
import { aiguilleGeiger, aiguilleMinuit, essaim, type Palier } from "./logique";

const NUIT = "var(--c-nuit)";
/** L’ombre d’une chose : l’encre, très légère, sur la couleur du moment. */
const OMBRE = "var(--rainure)";

/** Un sol : son sommet au milieu de l’image, à zéro. La feuille de style le monte. Il déborde assez pour qu’aucune secousse n’en montre le bord. */
const SOL = "M-320 368Q960-368 2240 368V1800H-320Z";

/** D’où partent les missiles, entre les joueurs et la bombe, là où rien ne se lit : place, retard. */
const MISSILES = [[626, 0], [1294, 1700]] as const;

/** L’écran qui craque, depuis plus loin que ses bords : jamais sur les lettres ni sur le mot. */
const FISSURES = [
  "M-220 190 0 236 92 268 128 352 216 384 236 462M128 352 74 430 96 520M216 384 300 372",
  "M2140 150 1920 196 1836 252 1812 338 1724 366 1700 452M1812 338 1868 418 1846 500M1724 366 1650 340",
  "M-220 790 0 742 104 716 178 772 262 748M178 772 170 858 236 910",
  "M2140 850 1920 800 1822 764 1760 812 1668 784M1760 812 1772 896",
  "M590 1200 610 1080 640 1004 596 948 652 900M1330 1200 1306 1080 1282 1010 1330 962 1290 906",
].join("");

/** Le sourire de l’ombre : un croissant plein de dents, qui dépasse de part et d’autre de celui qui tient la bombe. */
const GUEULE = `${Array.from({ length: 19 }, (_, i) => {
  const x = 400 + (i * 1120) / 18;
  return `${i ? "L" : "M"}${x.toFixed(0)} ${(640 + 130 * (1 - ((x - 960) / 560) ** 2) + (i % 2 ? 74 : 0)).toFixed(0)}`;
}).join("")}Q960 1190 400 640Z`;

/** Derrière tout le monde. */
export function TeleDecor({ palier }: { palier: Palier }) {
  const grave = palier === "alerte" || palier === "panique";
  const panique = palier === "panique";
  return (
    <div className="cvs-tele-fond" aria-hidden="true">
      {/* Les deux collines où tout le monde se tient, puis les deux marées qui les recouvrent. */}
      {["fond", "colline", "corail", "rouge"].map((sol) => <svg key={sol} className={`cvs-tele-sol cvs-tele-sol--${sol}`} viewBox="0 0 1920 1080"><path d={SOL} /></svg>)}
      {panique && <i className="cvs-tele-gyrophare" />}
      {/* L’ombre de la bombe se dresse derrière elle, et finit par regarder tout le monde. */}
      {grave && (
        <svg className="cvs-tele-ombre" viewBox="0 0 1920 1080">
          {/* Une tête au menton fin : à sa base, elle laisserait les noms du premier rang sur du rouge sombre. */}
          <path className="cvs-tele-ombre__corps" d="M960-20C1300 90 1500 330 1530 700C1524 780 1400 900 1250 1080L1180 1500H740L670 1080C520 900 396 780 390 700C420 330 620 90 960-20Z" fill={OMBRE} />
          {/* Au-dessus de l’horloge et du compteur : la bombe lui sert de nez. */}
          <g className="cvs-tele-ombre__yeux">
            <path d="M548 196Q672 172 802 300 646 364 548 196ZM1372 196Q1248 172 1118 300 1274 364 1372 196Z" fill="var(--c-cueillette)" />
            <path d="M676 218Q706 262 690 318 654 270 676 218ZM1244 218Q1214 262 1230 318 1266 270 1244 218Z" fill={NUIT} />
          </g>
          <path className="cvs-tele-ombre__gueule" d={GUEULE} fill="var(--c-cueillette)" />
        </svg>
      )}
      {panique && (
        <svg viewBox="0 0 1920 1080">
          {MISSILES.map(([x, retard]) => (
            <g key={x} transform={`translate(${x} 960) scale(0.62)`}>
              <g className="cvs-tele-missile" strokeWidth="13" strokeLinejoin="round" style={{ animationDelay: `${retard}ms` }}>
                <path d="M-30-150Q-44-60 0 20 44-60 30-150Z" fill="var(--c-cueillette)" stroke={NUIT} />
                <path d="M0-520C34-484 44-446 44-404V-200L74-140H-74L-44-200V-404C-44-446-34-484 0-520Z" fill="var(--c-lampe)" stroke={NUIT} />
                <Trefle y={-316} taille={0.8} />
              </g>
            </g>
          ))}
        </svg>
      )}
      {panique && (
        <svg className="cvs-tele-fissures" viewBox="0 0 1920 1080" fill="none" stroke="var(--papier)" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round"><path d={FISSURES} /></svg>
      )}
    </div>
  );
}

/** Des bandes de chantier au ras de l’écran : rien à y lire. Hors de la caméra, le zoom les couperait. */
export const TeleBandes = () => <div className="cvs-tele-bandes" aria-hidden="true"><i /><i /></div>;

/** Les paupières de l’image, ouvertes hors de l’écran. Elles se ferment au point de non-retour et pour la fausse fin (pouls.tsx) ; la bombe et ses lettres restent devant. */
export function TelePaupieres({ boite }: { boite: RefObject<HTMLDivElement | null> }) {
  return (
    <div ref={boite} className="cvs-tele-paupieres" aria-hidden="true">
      <svg viewBox="0 0 1920 1080"><path d="M-400 1500V700Q960 380 2320 700V1500Z" fill="var(--c-store)" /></svg>
      {/* Celle du haut passe devant : fermée, son arc dessine un œil clos. */}
      <svg viewBox="0 0 1920 1080"><path d="M-400-500H2320V560Q960 880-400 560Z" fill="var(--j-tomate)" stroke={NUIT} strokeWidth="18" /></svg>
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

/** Deux yeux qui avancent sur les paupières closes, puis une gueule qui claque sur l’écran. Cachée : la fausse fin l’anime (pouls.tsx). */
export function TeleGueule() {
  return (
    <>
      <svg className="cvs-tele-guet" viewBox="0 0 1920 1080" aria-hidden="true">
        <path d="M300 300Q520 268 742 474 470 590 300 300ZM1620 300Q1400 268 1178 474 1450 590 1620 300Z" fill="var(--c-cueillette)" stroke={NUIT} strokeWidth="14" strokeLinejoin="round" />
        <path d="M540 352Q588 420 556 500 512 430 540 352ZM1380 352Q1332 420 1364 500 1408 430 1380 352Z" fill={NUIT} />
      </svg>
      {(["haut", "bas"] as const).map((cote) => (
        <svg key={cote} className={cote === "haut" ? "cvs-tele-gueule cvs-tele-machoire--haut" : "cvs-tele-gueule cvs-tele-machoire--bas"} viewBox="0 0 1920 1080" strokeLinejoin="round" aria-hidden="true">
          <path d={CROCS[cote]} fill="var(--c-lampe)" stroke={NUIT} strokeWidth="16" />
          {/* La gencive cache la racine des crocs. */}
          <path d={cote === "haut" ? "M-300-700H2300V236Q960 316-300 236Z" : "M-300 1800H2300V874Q960 794-300 874Z"} fill={NUIT} stroke="var(--j-tomate)" strokeWidth="10" />
        </svg>
      ))}
    </>
  );
}

/** Pas une nuée : sur du rouge vif, chaque paquet de mouches qui passe compte pour un éclair. */
const MOUCHES = 44;
const ESSAIM = { large: 750, haut: 500 };

/** Un essaim qui tourne autour de celui qui tient la bombe. Rien en mouvement réduit. */
export function TeleEssaim({ tension }: { tension: number }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const courante = useRef(tension);
  useEffect(() => {
    courante.current = tension;
  }, [tension]);
  useEffect(() => {
    const el = toile.current;
    const c = el?.getContext("2d");
    if (!el || !c || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const style = getComputedStyle(el);
    const [corps, aile] = ["--c-rue", "--c-lampe"].map((n) => style.getPropertyValue(n).trim()) as [string, string];
    const nuee = Array.from({ length: MOUCHES }, () => ({ angle: Math.random() * 6.28, rayon: 110 + Math.random() * 205, tour: (2.4 + Math.random() * 3.6) * (Math.random() < 0.5 ? -1 : 1), phase: Math.random() * 6.28, taille: 3 + Math.random() * 2.4 }));
    let id = 0;
    let avant = performance.now();
    const image = (t: number) => {
      const dt = Math.min(0.05, Math.max(0, (t - avant) / 1000));
      avant = t;
      const part = essaim(courante.current);
      c.clearRect(0, 0, ESSAIM.large, ESSAIM.haut);
      const places = nuee.slice(0, Math.round(MOUCHES * part)).map((m) => {
        m.angle += m.tour * dt * (0.7 + 0.9 * part);
        const r = m.rayon * (1 + 0.32 * Math.sin(t / 310 + m.phase));
        return [ESSAIM.large / 2 + Math.cos(m.angle) * r + Math.sin(t / 90 + m.phase) * 10, ESSAIM.haut / 2 + Math.sin(m.angle) * r * 0.58 + Math.cos(t / 70 + m.phase) * 10, m.taille] as const;
      });
      // Des ailes pâles qui ne battent pas : cent petits battements, au même endroit, feraient un éclair.
      const points = (teinte: string, large: number, haut: number) => {
        c.fillStyle = teinte;
        c.beginPath();
        for (const [x, y, n] of places) {
          c.moveTo(x, y);
          c.ellipse(x, y, n * large, n * haut, 0, 0, 6.3);
        }
        c.fill();
      };
      points(aile, 2.2, 0.6);
      points(corps, 1, 1.2);
      id = requestAnimationFrame(image);
    };
    id = requestAnimationFrame(image);
    return () => cancelAnimationFrame(id);
  }, []);
  return <canvas ref={toile} className="cvs-tele-essaim" width={ESSAIM.large} height={ESSAIM.haut} aria-hidden="true" />;
}

/** Accrochés à la pancarte de la bombe : l’horloge de l’apocalypse et le compteur Geiger. Ils montrent la tension, jamais l’heure. */
export function TeleInstruments({ tension }: { tension: number }) {
  return (
    <>
      <svg className="cvs-tele-cadran" viewBox="-100 -100 200 200" aria-hidden="true">
        <circle r="88" fill="var(--c-lampe)" stroke={NUIT} strokeWidth="11" />
        <path d="M0 0-41.5-71.9A83 83 0 0 1 0-83Z" fill="var(--c-store)" />
        {Array.from({ length: 12 }, (_, i) => <path key={i} d="M0-78V-66" transform={`rotate(${i * 30})`} stroke={NUIT} strokeWidth={i % 3 ? 5 : 10} strokeLinecap="round" />)}
        <path d="M0 0V-42" transform="rotate(-6)" stroke={NUIT} strokeWidth="12" strokeLinecap="round" />
        <g className="cvs-tele-aiguillage" style={{ transform: `rotate(${aiguilleMinuit(tension)}deg)` }}><path d="M0 12V-68" stroke="var(--j-tomate)" strokeWidth="9" strokeLinecap="round" /></g>
        <circle r="9" fill={NUIT} />
      </svg>
      <svg className="cvs-tele-geiger" viewBox="0 0 220 190" aria-hidden="true">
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
    </>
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
/** Leurs cœurs tombent entre les places des joueurs : jamais dans les yeux de quelqu’un, quel que soit leur nombre. */
const VITRE = [choc(330, 262, 17, 640, 1), choc(1846, 596, 14, 520, 2), choc(1700, 170, 13, 430, 3), choc(66, 900, 13, 430, 4), choc(1180, 1010, 11, 380, 5), choc(70, 520, 12, 400, 6), choc(960, 90, 11, 340, 7)];

/** L’écran de la télé a pris le choc, et il reste fendu : `nombre` impacts, un de plus à chaque explosion. `use` : ceux des bombes d’avant, derrière tout le monde. */
export function TeleVerre({ nombre, use = false }: { nombre: number; use?: boolean }) {
  return (
    <svg className={use ? "cvs-tele-verre cvs-tele-verre--use" : "cvs-tele-verre"} viewBox="0 0 1920 1080" fill="none" stroke="var(--papier)" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {VITRE.slice(0, nombre).map(({ fentes, eclats }) => (
        <g key={fentes}>
          <path d={eclats} fill="var(--papier)" fillOpacity="0.5" stroke="none" />
          {!use && <path d={fentes} stroke={NUIT} strokeWidth="8" />}
          <path d={fentes} strokeWidth={use ? 4 : 3} />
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
    const teintes = (genre === "braises" ? ["--c-cueillette", "--c-lampe", "--papier"] : ["--c-argent-fonce", "--c-trait", "--c-cueillette", "--c-rue"]).map((n) => style.getPropertyValue(n).trim());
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
