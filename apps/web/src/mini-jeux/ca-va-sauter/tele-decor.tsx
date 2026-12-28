"use client";

// Le décor qui devient fou, palier après palier : lueur, collines, silos et missiles en ombre, bandes de chantier, fausse alerte
// générale, horloge de l’apocalypse, compteur Geiger, fissures. Et après : le champignon, l’onde de choc, les cendres.
// Tout est dessiné pour Blink Party, en aplats : aucune ville, aucune victime, aucune image réelle.

import { useEffect, useRef } from "react";
import { Trefle } from "./bombe";
import { aiguilleGeiger, aiguilleMinuit, type Palier } from "./logique";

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

/** Derrière tout le monde. */
export function TeleDecor({ palier }: { palier: Palier }) {
  const grave = palier === "alerte" || palier === "panique";
  const panique = palier === "panique";
  return (
    <div className="cvs-tele-fond" aria-hidden="true">
      <i className="cvs-tele-nuit" />
      <i className="cvs-tele-lueur" />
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
      <i className="cvs-tele-bord" />
      {panique && (
        <svg className="cvs-tele-fissures" viewBox="0 0 1920 1080" fill="none" strokeLinejoin="round" strokeLinecap="round">
          <path d={FISSURES} stroke={OMBRE} strokeWidth="14" />
          <path d={FISSURES} stroke="var(--c-brume)" strokeWidth="4" />
        </svg>
      )}
      {grave && <i className="cvs-tele-bande"><i /></i>}
      {grave && !panique && <i className="cvs-tele-bande cvs-tele-bande--bas"><i /></i>}
      {panique && <div className="cvs-tele-alerte"><i data-texte={ALERTE} /></div>}
    </div>
  );
}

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

/** Le champignon : trois boules de crème, une colonne, une collerette. Il a l’air très content de lui. */
export function TeleChampignon() {
  return (
    <>
      <svg className="cvs-tele-onde" viewBox="-500 -170 1000 340" aria-hidden="true">
        <ellipse rx="484" ry="150" fill="none" stroke="var(--c-lampe)" strokeWidth="22" />
        <ellipse rx="420" ry="122" fill="none" stroke="var(--c-cueillette)" strokeWidth="12" />
      </svg>
      <svg className="cvs-tele-champignon" viewBox="-600 -860 1200 900" aria-hidden="true">
        <g stroke={NUIT} strokeWidth="13" strokeLinejoin="round">
          <path d="M-104-60C-60-170-66-280-128-400H128C66-280 60-170 104-60Z" fill="var(--c-store)" />
          <path d="M-34-66C-14-180-18-290-52-392H26C6-280 10-180 24-66Z" fill="var(--c-cueillette)" stroke="none" />
          <path d="M-350 30C-420-20-340-96-262-70-236-140-128-140-104-84-60-120 60-120 104-84 128-140 236-140 262-70 340-96 420-20 350 30Z" fill="var(--d-braise)" />
          <path d="M-226-346C-262-390-216-436-160-420H160C216-436 262-390 226-346 150-306-150-306-226-346Z" fill="var(--d-braise)" />
          <path d="M-470-440C-590-470-590-640-452-668-440-784-268-830-176-756-112-862 112-862 176-756 268-830 440-784 452-668 590-640 590-470 470-440 330-372-330-372-470-440Z" fill="var(--c-store)" />
          <path d="M-388-500C-470-530-452-636-356-640-330-722-206-742-140-684-76-762 76-762 140-684 206-742 330-722 356-640 452-636 470-530 388-500 250-452-250-452-388-500Z" fill="var(--c-cueillette)" stroke="none" />
          <path d="M-262-540C-300-592-226-652-150-628-86-694 86-694 150-628 226-652 300-592 262-540 160-508-160-508-262-540Z" fill="var(--c-lampe)" stroke="none" />
        </g>
        {/* Ses yeux, plissés de plaisir, juste au-dessus de la colonne. */}
        <path d="M-92-452q26-30 52 0M40-452q26-30 52 0" fill="none" stroke={NUIT} strokeWidth="13" strokeLinecap="round" />
        <path d="M-30-428q30 26 60 0" fill="none" stroke={NUIT} strokeWidth="11" strokeLinecap="round" />
      </svg>
    </>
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
