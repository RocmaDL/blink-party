"use client";

// Le sillon : une case par lettre, creusée dans la terre du potager. Une lettre dévoilée tombe du ciel, rebondit, se plante.
import { useEffect, useRef, useState } from "react";
import { couperMot, coteDesCases, lireCases, type Case } from "./logique";
import { sonnerLettre } from "./son-trait";
import "./tele-trait.css";

const ECART = 8;
/** Moment où la lettre touche le fond de sa case, dans la chute de 860 ms (voir @keyframes tpt-tombe). */
const TOUCHE_MS = 480;
/** À la révélation, les lettres tombent de gauche à droite, à pas inégaux. */
const pas = (i: number) => Math.round(i * 78 + 26 * Math.sin(i * 2.3));

interface PropsTeleSillon {
  cases: readonly Case[];
  largeur: number;
  max?: number;
  /** Place en hauteur : un mot sur deux rangées rapetisse quand la liste des joueurs est longue. */
  hauteur?: number;
  /** Le mot est révélé : les dernières lettres tombent à la suite, puis tout pousse. */
  revele?: boolean;
  /** Retard de chaque lettre, à la place des pas de la révélation (introduction). */
  retards?: readonly number[];
  muet?: boolean;
}

export function TeleSillon({ cases, largeur, max = 104, hauteur, revele = false, retards, muet = false }: PropsTeleSillon) {
  const rangees = couperMot(cases, 10, 15);
  const cote = coteDesCases(rangees, largeur, ECART, max, hauteur);
  const connues = cases.flatMap((c, i) => (c.lettre && !c.separateur ? [i] : []));
  /** Déjà là quand la télé s’ouvre : ces lettres ne retombent pas. */
  const [auDepart] = useState(() => (retards ? [] : connues));
  const retard = (i: number) => retards?.[i] ?? (revele ? pas(i) : 0);
  /** Un mot long qui tombe d’un coup se passe d’éclats de terre : la télé garde ses images par seconde. */
  const terre = !revele || connues.length <= 9;

  const sonnees = useRef(new Set(auDepart));
  const cle = connues.join();
  // Annulés au départ de l’écran seulement (pause, fin du tour) : une lettre de plus ne doit pas faire taire les précédentes.
  const plocs = useRef<number[]>([]);
  useEffect(() => {
    const ids = plocs.current;
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, []);
  useEffect(() => {
    if (muet) return;
    for (const i of cle ? cle.split(",").map(Number) : []) {
      if (sonnees.current.has(i)) continue;
      sonnees.current.add(i);
      const rang = sonnees.current.size;
      plocs.current.push(window.setTimeout(() => sonnerLettre(rang), (revele ? pas(i) : 0) + TOUCHE_MS));
    }
  }, [cle, revele, muet]);

  return (
    <div className="tpt-sillon" role="img" aria-label={lireCases(cases)} style={{ ["--cote" as string]: `${cote}px`, ["--ecart" as string]: `${ECART}px` }}>
      {rangees.map((r) => (
        <div key={r.debut} className="tpt-sillon__rangee">
          {r.cases.map((c, k) => {
            const i = r.debut + k;
            if (c.separateur) return <span key={i} className="tpt-sillon__signe">{c.lettre === " " ? "" : c.lettre}</span>;
            return (
              <span key={i} className="tpt-sillon__trou">
                {c.lettre && <TeleLettre lettre={c.lettre} posee={auDepart.includes(i)} retard={retard(i)} terre={terre} />}
                {revele && <TelePousse retard={760 + pas(i)} penche={i % 2 ? 1 : -1} />}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Une lettre et sa chute. Le retard est pris à son arrivée : le changer ensuite la ferait retomber. */
function TeleLettre({ lettre, posee, retard, terre }: { lettre: string; posee: boolean; retard: number; terre: boolean }) {
  const [delai] = useState(retard);
  if (posee) return <b className="tpt-lettre">{lettre}</b>;
  return (
    <>
      <b className="tpt-lettre tpt-lettre--tombe" style={{ animationDelay: `${delai}ms` }}>{lettre}</b>
      {terre && (
        <svg className="tpt-motte" viewBox="0 0 120 56" style={{ animationDelay: `${delai + TOUCHE_MS}ms` }} aria-hidden="true">
          <ellipse cx="13" cy="20" rx="7" ry="5.5" />
          <ellipse cx="76" cy="8" rx="7" ry="5.5" />
          <ellipse cx="106" cy="17" rx="7" ry="5.5" />
        </svg>
      )}
    </>
  );
}

function TelePousse({ retard, penche }: { retard: number; penche: number }) {
  return (
    <svg className="tpt-pousse" viewBox="-20 -30 40 30" style={{ animationDelay: `${retard}ms` }} aria-hidden="true">
      <g transform={`scale(${penche} 1)`} stroke="var(--c-nuit)" strokeWidth="2.5" strokeLinejoin="round" fill="var(--c-feuille)">
        <path d="M0 0Q-1-8 1-14" fill="none" stroke="var(--c-feuille)" strokeWidth="4" strokeLinecap="round" />
        <path d="M1-13Q-15-12-17-25-3-27 1-13Z" />
        <path d="M1-13Q3-27 16-28 16-15 1-13Z" />
      </g>
    </svg>
  );
}
