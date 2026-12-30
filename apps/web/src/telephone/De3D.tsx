"use client";

import { useEffect, useState } from "react";
import { De } from "../da";
import { vibrer } from "./commun";

const FACES = [1, 6, 2, 5, 3, 4] as const;

/** Il revient à la place de « Le garder » : inerte un court instant, le second appui d’un double appui ne le lance pas. */
const GARDE_MS = 350;

/** Le dé en volume : six faces des dessins 2D posées en CSS 3D (transform seulement, sans image ni calcul en plus). */
export function Cube({ neutre = false }: { neutre?: boolean }) {
  return (
    <span className="de3d" aria-hidden="true">
      <span className="de3d__cube">
        {FACES.map((v, i) => (
          <span key={v} className={`de3d__face de3d__face--${i + 1}`}>
            {neutre ? (i === 0 ? "?" : "") : <De valeur={v} taille={92} />}
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * Le disque du dé : une seule action. Au contact il s’enfonce et le téléphone vibre ; au lâcher, le dé part vers la
 * télé, où il roule. Le nom complet (« Lancer le dé ») est pour les lecteurs d’écran.
 */
export function BoutonDe({ neutre = false, nom, parti, surLancer }: { neutre?: boolean; nom: string; parti: boolean; surLancer: () => void }) {
  const [appuye, setAppuye] = useState(false);
  const [pret, setPret] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setPret(true), GARDE_MS);
    return () => clearTimeout(t);
  }, []);
  return (
    <button
      type="button"
      className={`bp-bouton-de ${parti ? "bp-bouton-de--parti" : "bp-bouton-de--appelle"} ${appuye ? "bp-bouton-de--appuye" : ""}`}
      disabled={parti}
      inert={!pret}
      aria-label={parti ? "Dé lancé" : nom}
      onPointerDown={() => {
        setAppuye(true);
        vibrer(12);
      }}
      onPointerUp={() => setAppuye(false)}
      onPointerCancel={() => setAppuye(false)}
      onPointerLeave={() => setAppuye(false)}
      onClick={() => {
        vibrer([25, 40, 60]);
        surLancer();
      }}
    >
      <Cube neutre={neutre} />
      <span className="bp-bouton-de__mot">Lancer</span>
    </button>
  );
}
