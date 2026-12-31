"use client";

// L’explosion, à la hauteur de la peur qui la précède. Les images d’impact (impact.tsx), une boule de feu qui avale l’écran, la fumée noire ; et quand elle
// se déchire, la bête est là, plus grande que l’image, la gueule ouverte. Tout suit `--puissance` (logique.ts) : la première secoue,
// la dernière arrache tout. Après la dernière image d’impact, presque blanche, la lumière ne fait que descendre.

import { useEffect, useRef } from "react";

const alea = (n: number): number => Math.abs(Math.sin(n * 127.1 + 11.7) * 43758.5) % 1;

/** Un contour de fumée : une ellipse faite de grosses bouffées inégales. */
export function bouffees(cx: number, cy: number, rx: number, ry: number, nombre: number, graine: number): string {
  const points = Array.from({ length: nombre }, (_, i) => {
    const a = ((i + 0.5 * alea(graine + i)) / nombre) * 2 * Math.PI;
    const r = 0.9 + 0.2 * alea(graine * 3 + i * 7);
    return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r] as const;
  });
  return points.reduce((d, [x, y], i) => {
    const [px, py] = points[(i + nombre - 1) % nombre] as readonly [number, number];
    const rayon = Math.hypot(x - px, y - py) * 0.6;
    return i === 0 ? `M${x.toFixed(0)} ${y.toFixed(0)}` : `${d}A${rayon.toFixed(0)} ${rayon.toFixed(0)} 0 0 1 ${x.toFixed(0)} ${y.toFixed(0)}`;
  }, "").concat(`A${rx * 0.3} ${rx * 0.3} 0 0 1 ${(points[0] as readonly [number, number]).map((n) => n.toFixed(0)).join(" ")}Z`);
}

/** Des flammes au sol, en dents irrégulières. */
function flammes(hauteur: number, pas: number, graine: number): string {
  let d = "M-200 1300V1000";
  for (let x = -200, i = 0; x < 2120; x += pas, i++) d += `Q${x + pas * 0.3} ${1010 - hauteur * 0.3} ${x + pas * (0.4 + 0.3 * alea(graine + i))} ${(1010 - hauteur * (0.45 + 0.55 * alea(graine * 5 + i))).toFixed(0)}Q${x + pas * 0.72} ${1000 - hauteur * 0.12} ${x + pas} 1000`;
  return `${d}V1300Z`;
}

/** Des crocs inégaux plantés le long d’une mâchoire, de (x0, y) à (x1, y) ; `creux` : de combien elle se bombe au milieu. Deux canines dépassent. */
function crocs(x0: number, x1: number, y: number, creux: number, longueur: number, nombre: number, graine: number): string {
  const bord = (u: number) => [x0 + (x1 - x0) * u, y + creux * 4 * u * (1 - u)] as const;
  return Array.from({ length: nombre }, (_, i) => {
    const [ax, ay] = bord((i + 0.04) / nombre);
    const [bx, by] = bord((i + 0.96) / nombre);
    const canine = i === 1 || i === nombre - 2;
    const long = longueur * (canine ? 1.7 : 0.6 + 0.45 * alea(graine + i));
    const pointe = (ax + bx) / 2 + (0.5 - (i + 0.5) / nombre) * 34;
    return `M${ax.toFixed(0)} ${ay.toFixed(0)}Q${((ax + pointe) / 2 + 5).toFixed(0)} ${(ay + long * 0.45).toFixed(0)} ${pointe.toFixed(0)} ${((ay + by) / 2 + long).toFixed(0)}Q${((bx + pointe) / 2 - 5).toFixed(0)} ${(by + long * 0.45).toFixed(0)} ${bx.toFixed(0)} ${by.toFixed(0)}Z`;
  }).join("");
}

const NUAGE = { tete: bouffees(960, 330, 820, 330, 15, 2), front: bouffees(960, 130, 560, 190, 11, 5), joues: bouffees(960, 520, 600, 200, 13, 9), sol: bouffees(960, 1150, 1240, 120, 19, 14) };
const FEU = { loin: flammes(330, 150, 3), pres: flammes(190, 105, 8) };
/** La gueule hurle : la lèvre du haut remonte, la mâchoire du bas tombe. Jamais un sourire. */
const GUEULE = { trou: "M520 520Q960 290 1400 520 1440 640 1290 706 960 760 630 706 480 640 520 520Z", haut: crocs(540, 1380, 510, -106, 64, 13, 4), bas: crocs(650, 1270, 704, 26, -58, 10, 9) };

/** Derrière les joueurs : le ciel en feu, et la bête qui sort de la fumée. */
export function TeleEnfer() {
  return (
    <div className="cvs-tele-enfer" aria-hidden="true">
      <svg viewBox="0 0 1920 1080"><path d="M-320-320H2240V1400H-320Z" fill="var(--j-tomate)" /><ellipse cx="960" cy="690" rx="1010" ry="650" fill="var(--c-store)" /></svg>
      <svg className="cvs-tele-colonne" viewBox="0 0 1920 1080">
        <path d="M640 1080C800 960 800 760 700 560H1220C1120 760 1120 960 1280 1080Z" fill="var(--c-rue)" />
        <path d="M740 1080C860 940 850 780 790 580H1130C1070 780 1060 940 1180 1080Z" fill="var(--j-tomate)" />
        <path d="M830 1080C900 940 890 800 860 600H1060C1030 800 1020 940 1090 1080Z" fill="var(--c-cueillette)" />
      </svg>
      <svg className="cvs-tele-bete" viewBox="0 0 1920 1080" strokeLinejoin="round">
        <path d={NUAGE.tete} fill="var(--c-rue)" stroke="var(--j-tomate)" strokeWidth="16" />
        <path d={NUAGE.joues} fill="var(--c-rue)" />
        <path d={NUAGE.front} fill="var(--c-nuit)" />
        {/* La braise court dans la fumée. */}
        <path d="M230 260 350 330 310 420 430 500M1690 260 1570 330 1610 420 1490 500M700 60 770 120 740 180M1220 60 1150 120 1180 180" fill="none" stroke="var(--c-store)" strokeWidth="11" strokeLinecap="round" />
        <g className="cvs-tele-bete__yeux">
          <path d="M400 150Q640 196 850 356 560 420 400 150ZM1520 150Q1280 196 1070 356 1360 420 1520 150Z" fill="var(--c-cueillette)" stroke="var(--j-tomate)" strokeWidth="20" />
          <path d="M520 226Q660 250 770 336 610 350 520 226ZM1400 226Q1260 250 1150 336 1310 350 1400 226Z" fill="var(--c-lampe)" />
          <path d="M664 214Q692 290 672 372 636 294 664 214ZM1256 214Q1228 290 1248 372 1284 294 1256 214Z" fill="var(--c-rue)" />
          {/* Les plis du front, froncés entre les yeux. */}
          <path d="M880 236Q930 268 926 330M1040 236Q990 268 994 330" fill="none" stroke="var(--c-store)" strokeWidth="13" strokeLinecap="round" />
        </g>
        <g className="cvs-tele-bete__gueule">
          <path d={GUEULE.trou} fill="var(--c-cueillette)" stroke="var(--j-tomate)" strokeWidth="18" />
          <path d={GUEULE.haut} fill="var(--c-rue)" />
          <path d={GUEULE.bas} fill="var(--c-rue)" />
        </g>
      </svg>
      <svg className="cvs-tele-flammes" viewBox="0 0 1920 1080"><path d={FEU.loin} fill="var(--j-tomate)" /></svg>
      <svg className="cvs-tele-flammes cvs-tele-flammes--pres" viewBox="0 0 1920 1080"><path d={FEU.pres} fill="var(--c-cueillette)" /></svg>
      <svg viewBox="0 0 1920 1080"><path d={NUAGE.sol} fill="var(--c-rue)" /></svg>
    </div>
  );
}

/** Du plus clair au plus sombre : la lumière ne remonte jamais. */
const BOULES = [["var(--c-cueillette)", 21], ["var(--c-store)", 33], ["var(--j-tomate)", 47], ["var(--c-rue)", 58]].map(([teinte, graine]) => ({ teinte: teinte as string, d: bouffees(960, 540, 900, 700, 16, graine as number) }));

/** La première boule gonfle déjà derrière la dernière image d’impact : à son retrait, elle couvre tout l’écran, sans un instant de noir. */
const DEPART_FEU = [-210, 40, 130, 230];

/** Devant tout, sauf ce qui se lit : la boule de feu. Elle naît dans la dernière image d’impact. */
export function TeleBrasier() {
  return (
    <div className="cvs-tele-brasier" aria-hidden="true">
      {BOULES.map(({ teinte, d }, i) => <svg key={teinte} viewBox="0 0 1920 1080" style={{ animationDelay: `calc(var(--choc) + ${DEPART_FEU[i]}ms)` }}><path d={d} fill={teinte} /></svg>)}
    </div>
  );
}

const TOILE = { large: 960, haut: 540 };
const DEBRIS_S = 3.2;
/** La dernière boule, celle de fumée, a commencé à grossir (`BOULES`). */
const FUMEE_S = 0.44;

/** Des gravats, des braises et du verre projetés vers nous. Quelques-uns frôlent l’écran. Rien en mouvement réduit. */
export function TeleDebris({ force }: { force: number }) {
  const toile = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = toile.current;
    const c = el?.getContext("2d");
    if (!el || !c || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const style = getComputedStyle(el);
    const teintes = ["--c-rue", "--c-nuit", "--c-rue", "--c-store", "--c-cueillette", "--c-lampe"].map((n) => style.getPropertyValue(n).trim());
    // Ils jaillissent de la fumée noire, peu nombreux mais gros : une nuée sombre devant le feu clair clignoterait plus de trois fois par seconde.
    const debris = Array.from({ length: Math.round(24 + 48 * force) }, (_, i) => {
      const angle = Math.random() * 6.28;
      const frole = i % 9 === 0;
      const verre = i % 6 === 5;
      const cotes = verre ? 3 : 5 + (i % 3);
      return {
        dx: Math.cos(angle), dy: Math.sin(angle) - 0.35, v: 180 + Math.random() * 520 * (0.6 + 0.6 * force),
        taille: verre ? 8 + Math.random() * 10 : 8 + Math.random() * 14, frole, retard: FUMEE_S + (frole ? Math.random() * 1.4 : 0), vers: frole ? 4 + 4 * force : Math.random() * 0.8, chute: 90 + Math.random() * 240, tour: (Math.random() - 0.5) * 16,
        // Un éclat de verre est long et pointu ; une pierre, cabossée.
        coins: Array.from({ length: cotes }, (_, k) => ({ a: ((k + Math.random() * 0.5) / cotes) * 6.28, r: verre ? (k ? 0.5 : 1.9) : 0.55 + Math.random() * 0.5 })), teinte: teintes[i % teintes.length] as string,
      };
    });
    const debut = performance.now();
    let id = 0;
    const image = (t: number) => {
      const s = Math.max(0, (t - debut) / 1000);
      c.clearRect(0, 0, TOILE.large, TOILE.haut);
      if (s > DEBRIS_S) return;
      for (const d of debris) {
        const age = s - d.retard;
        if (age < 0) continue;
        const elan = 1 - Math.exp(-2.4 * age);
        const pres = 1 + d.vers * age * 1.6;
        // Ceux qui nous frôlent grossissent et sortent de l’image en un quart de seconde : jamais une masse qui cache la bête.
        const ecart = d.v * elan * (d.frole ? pres : 1 + d.vers * age * 0.3);
        // À la fin, ils rapetissent : jamais une pierre à moitié transparente sur le mot.
        const r = d.taille * pres * Math.min(1, (DEBRIS_S - s) * 3);
        const x = TOILE.large / 2 + d.dx * ecart;
        const y = TOILE.haut / 2 + d.dy * ecart + d.chute * age * age;
        if (x < -r || x > TOILE.large + r || y < -r || y > TOILE.haut + r) continue;
        c.fillStyle = d.teinte;
        c.beginPath();
        for (const p of d.coins) c.lineTo(x + Math.cos(p.a + d.tour * age) * r * p.r, y + Math.sin(p.a + d.tour * age) * r * p.r);
        c.fill();
      }
      id = requestAnimationFrame(image);
    };
    id = requestAnimationFrame(image);
    return () => cancelAnimationFrame(id);
  }, [force]);
  return <canvas ref={toile} className="cvs-tele-debris" width={TOILE.large} height={TOILE.haut} aria-hidden="true" />;
}
