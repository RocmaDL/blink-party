"use client";

// La roue des mini-jeux, pendant `transition_mini_jeu` : une roue de fête foraine, un personnage par jeu, et la Pie qui
// passe la tête en haut de l’écran pour tenir le bec contre les clous. Le jeu tiré par le serveur prend ensuite l’écran.
// Tous les mouvements de la rotation sortent de `lib/roue.ts` et d’une seule horloge, qui s’arrête avec la pause.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { EtatPublic } from "@blink/shared";
import { Annonce, type JoueurAffiche } from "../composants";
import { Mira } from "../da";
import { angleRoue, approche, BUTE, CONTACT, clousPasses, dureeRotationMs, ecartClou, echelleQuartier, LACHE } from "../lib/roue";
import { jouerSon } from "../lib/sons";
import { trouverMiniJeu } from "../mini-jeux";
import { PersonnageJeu, teinteJeu } from "./PersonnageJeu";
import "./roue.css";

export type Roue = NonNullable<EtatPublic["roueMiniJeu"]>;

/** Rayon du plateau peint et du cercle de clous, dans le dessin de la roue (diamètre 1000). */
const PEINT = 456;
const CLOUS = 478;
/** Deux clics plus rapprochés que cela se fondent en un seul bruit. */
const CLIC_MS = 55;

const moinsDAnimations = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Point du cercle de rayon `r`, `degres` après le sommet dans le sens des aiguilles d’une montre. */
const point = (degres: number, r: number) => {
  const a = (degres * Math.PI) / 180;
  return `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`;
};

/** Le plateau peint : un quartier par jeu, un clou à chaque frontière. */
function Plateau({ choix }: { choix: Roue["choix"] }) {
  const pas = 360 / choix.length;
  return (
    <svg className="roue__plateau" viewBox="-500 -500 1000 1000" aria-hidden="true">
      <circle r="496" fill="var(--c-nuit)" />
      <circle r={CLOUS} fill="none" stroke="var(--c-trait)" strokeWidth="5" />
      {choix.map((c, i) => (
        <path key={c.id} d={`M0 0L${point((i - 0.5) * pas, PEINT)}A${PEINT} ${PEINT} 0 ${pas > 180 ? 1 : 0} 1 ${point((i + 0.5) * pas, PEINT)}Z`} fill={teinteJeu(c.id)} stroke="var(--c-nuit)" strokeWidth="9" strokeLinejoin="round" />
      ))}
      {choix.map((c, i) => <circle key={c.id} transform={`translate(${point((i + 0.5) * pas, CLOUS)})`} r="13" fill="var(--c-lampe)" stroke="var(--c-nuit)" strokeWidth="5" />)}
    </svg>
  );
}

/** La tête de la Pie, à l’envers du décor : elle dépasse du haut de l’écran, son bec descend jusqu’aux clous. */
function TetePie({ bec }: { bec: React.Ref<SVGGElement> }) {
  const bord = { stroke: "var(--c-nuit)", strokeWidth: 7, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <svg className="roue__pie" viewBox="-130 -110 260 290" aria-hidden="true">
      <path d="M-104 14C-118-60-70-150 0-150S118-60 104 14C94 62 48 78 0 78S-94 62-104 14Z" fill="var(--c-trait)" {...bord} />
      <g ref={bec}>
        <path d="M-30 56Q0 40 30 56L4 170Q0 176-4 170Z" fill="var(--c-cueillette)" {...bord} />
        <path d="M-13 74Q0 82 13 74" fill="none" {...bord} strokeWidth={5} />
      </g>
      <ellipse cx="-44" cy="12" rx="36" ry="40" fill="var(--c-lampe)" {...bord} strokeWidth={6} />
      <ellipse cx="44" cy="12" rx="36" ry="40" fill="var(--c-lampe)" {...bord} strokeWidth={6} />
      <circle cx="-36" cy="30" r="17" fill="var(--c-nuit)" />
      <circle cx="36" cy="30" r="17" fill="var(--c-nuit)" />
      <g className="roue__paupieres">
        <path d="M-86-40H-2V6L-80-2ZM86-40H2V6L80-2Z" fill="var(--c-trait)" />
        <path d="M-80-3-6 6M80-3 6 6" fill="none" {...bord} />
      </g>
    </svg>
  );
}

/** Le jeu tiré : un œil blanc s’ouvre sur son sol. S’il sort de la roue, son personnage en saute pour se poser sur son nom. */
export function JeuTire({ id, nom, equipe, sorti = false }: { id: string; nom: string; equipe: readonly JoueurAffiche[]; sorti?: boolean }) {
  return (
    <div className="tire" data-sol={trouverMiniJeu(id)?.sol ?? "ciel"}>
      <h1 className="sr-only">{nom}</h1>
      <Annonce variante="carton" surtitre={sorti && <span className="tire__saut" aria-hidden="true"><PersonnageJeu id={id} /></span>} titre={nom} equipe={equipe} />
    </div>
  );
}

export function RoueMiniJeu({ roue, pause, maintenant, avant, resultat }: { roue: Roue; pause: boolean; maintenant: () => number; avant: ReactNode; resultat: ReactNode }) {
  // Lu une seule fois, à l’arrivée : la durée ne change pas pendant que la roue tourne.
  const [duree] = useState(() => (moinsDAnimations() ? 0 : dureeRotationMs(roue.arretA, maintenant())));
  const [posee, setPosee] = useState(duree === 0);
  const [suspense, setSuspense] = useState(false);
  const n = roue.choix.length;
  const index = Math.max(0, roue.choix.findIndex((c) => c.id === roue.tireId));

  const enPause = useRef(pause);
  useEffect(() => { enPause.current = pause; }, [pause]);
  const camera = useRef<HTMLDivElement>(null);
  const tour = useRef<HTMLDivElement>(null);
  const texte = useRef<HTMLDivElement>(null);
  const bec = useRef<SVGGElement>(null);

  useEffect(() => {
    if (duree === 0) return;
    let image = 0, ecoule = 0, dernier = performance.now(), clous = 0, dernierClic = 0, pli = 0;
    const poser = (date: number) => {
      const dt = Math.max(0, date - dernier);
      dernier = date;
      if (!enPause.current) ecoule += dt;
      const u = Math.min(1, ecoule / duree);
      const angle = angleRoue(u, index, n);
      const passes = clousPasses(angle, n);
      const claque = passes > clous;
      if (claque && ecoule - dernierClic > CLIC_MS) {
        jouerSon("roulette_tic");
        dernierClic = ecoule;
      }
      clous = Math.max(clous, passes);
      // Le bec plie sous le clou, puis revient d’un coup. À pleine vitesse, il n’a pas le temps de revenir.
      const ecart = ecartClou(angle, n);
      const touche = u > BUTE * 0.7 && Math.abs(ecart) <= CONTACT;
      const cible = touche ? -16 * (ecart + CONTACT) / CONTACT : claque ? -30 : 0;
      pli += (cible - pli) * (touche || claque ? 1 : 1 - Math.exp(-dt / 45));
      const a = approche(u);
      if (tour.current) tour.current.style.transform = `rotate(${angle.toFixed(3)}deg)`;
      bec.current?.setAttribute("transform", `rotate(${pli.toFixed(2)} 0 48)`);
      if (camera.current) camera.current.style.transform = `translate(${(-370 * a).toFixed(1)}px, ${(560 * a).toFixed(1)}px) scale(${(0.5 + 0.475 * a).toFixed(4)})`;
      if (texte.current) {
        texte.current.style.opacity = String(Math.max(0, 1 - 2.2 * a));
        texte.current.style.transform = `translateX(${(-260 * a).toFixed(1)}px)`;
      }
      setSuspense(u > BUTE && u < LACHE);
      if (u >= 1) return setPosee(true);
      image = requestAnimationFrame(poser);
    };
    image = requestAnimationFrame(poser);
    return () => cancelAnimationFrame(image);
  }, [duree, index, n]);

  useEffect(() => {
    if (posee) jouerSon("mini_jeu_intro");
  }, [posee]);

  return (
    <div className={["grande-roue", posee ? "grande-roue--posee" : "", suspense ? "grande-roue--suspense" : ""].join(" ").trim()}>
      <div className="roue__avant" ref={texte} aria-hidden={posee}>{!posee && avant}</div>
      <div className="roue__camera" ref={camera}>
        <div className="roue__tour" ref={tour}>
          <Plateau choix={roue.choix} />
          <ul className="roue__jeux" aria-label="Les mini-jeux">
            {roue.choix.map((c, i) => (
              <li key={c.id} className="roue__jeu" style={{ "--place": `${(i * 360) / n}deg`, "--echelle": echelleQuartier(n) } as CSSProperties} aria-current={posee && i === index ? "true" : undefined}>
                <div className="roue__contenu">
                  <span className="roue__nom">{c.nom}</span>
                  <PersonnageJeu id={c.id} />
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="roue__moyeu" aria-hidden="true"><Mira taille={190} /></div>
        <TetePie bec={bec} />
      </div>
      {posee && resultat}
    </div>
  );
}
