import type { CSSProperties, ReactNode } from "react";
import type { Astre, JoueurPublic } from "@blink/shared";
import { Blink, Piece } from "../da";

/** Ce qui reste vide sous chaque dessin, en part de sa boîte (mesuré) : posé sur une pile ou une marche, un pion ne flotte pas. */
const SOUS_LES_PIEDS: Record<Astre, number> = { anneau: 0.18, croissant: 0.05, comete: 0.1, caillou: 0.12, soleil: 0.01, nuage: 0.21, satellite: 0.2, fusee: 0.03, soucoupe: 0.08, ballon: 0.01 };

/** La couleur du joueur, et de quoi le poser au sol (`--pied`). */
export const surPied = (j: JoueurPublic) => ({ "--joueur": `var(--j-${j.couleur})`, "--pied": SOUS_LES_PIEDS[j.astre] });

/** Ce qu’il possède : ses Blinks, puis ses pièces. Un compte qui change cligne. */
export function Avoir({ blinks, pieces }: Pick<JoueurPublic, "blinks" | "pieces">) {
  return (
    <span className="avoir" role="img" aria-label={`Blinks\u00A0: ${blinks}, pièces\u00A0: ${pieces}`}>
      <span><span key={blinks} className="bp-chiffre">{blinks}</span><Blink largeur={52} /></span>
      <span><span key={pieces} className="bp-chiffre">{pieces}</span><Piece taille={42} /></span>
    </span>
  );
}

/** Arrivées irrégulières (ms) : jamais en rang. */
const RETARDS = [180, 420, 260, 540, 330, 220, 480, 380, 300, 500];

/** Toute la table debout sur sa colline, une colonne chacun, le nom à ses pieds ; sur deux rangs dès sept. Toujours dans le même ordre : on se retrouve à sa place d’un écran à l’autre. */
export function Rangee({ joueurs, children }: { joueurs: readonly JoueurPublic[]; children: (j: JoueurPublic, i: number) => ReactNode }) {
  const n = joueurs.length;
  const deuxRangs = n > 6;
  return (
    <>
      <div className="rangee__colline" aria-hidden="true" />
      <ul className={deuxRangs ? "rangee rangee--deux-rangs" : "rangee"} style={{ "--n": n } as CSSProperties}>
        {joueurs.map((j, i) => {
          const x = (2 * i + 1) / n - 1; // de −1, bord gauche, à 1 : la colline descend de 44 px au bord
          return (
            <li key={j.id} className="rangee__joueur" style={{ ...surPied(j), "--y": `${Math.round((deuxRangs ? 20 : 44) * x * x)}px`, "--retard": `${RETARDS[i % RETARDS.length]}ms` } as CSSProperties}>
              {children(j, i)}
              <b className="rangee__nom">{j.pseudo}</b>
            </li>
          );
        })}
      </ul>
    </>
  );
}
