"use client";

import type { EtatPublic, JoueurPublic } from "@blink/shared";
import { Blink, Pion, Piece } from "../da";
import type { Pastille } from "./mise-en-scene";

const PAS = 92;

export function Classement({
  etat,
  pastilles,
  montrerPret,
  mien,
}: {
  etat: EtatPublic;
  pastilles: Record<string, Pastille[]>;
  montrerPret: boolean;
  mien?: string;
}) {
  const parId = new Map(etat.joueurs.map((j) => [j.id, j]));
  const ordre = etat.classement.map((id) => parId.get(id)).filter((j): j is JoueurPublic => !!j);
  // Joueurs absents du classement (début de partie) : à la suite.
  etat.joueurs.forEach((j) => {
    if (!ordre.includes(j)) ordre.push(j);
  });
  const index = new Map(ordre.map((j, i) => [j.id, i]));
  return (
    <div className="classement" style={{ height: Math.max(1, ordre.length) * PAS }} aria-label="Classement">
      {etat.joueurs.map((j, k) => {
        const i = index.get(j.id) ?? 0;
        const ps = pastilles[j.id] ?? [];
        return (
          <div
            key={j.id}
            className={`ligne-c ${j.connecte ? "" : "ligne-c--orbite"} ${mien === j.id ? "ligne-c--moi" : ""}`}
            style={{ position: "absolute", left: 0, right: 0, top: 0, transform: `translateY(${i * PAS}px)` }}
          >
            <span className="ligne-c__rang">{i + 1}</span>
            <Pion astre={j.astre} couleur={j.couleur} taille={64} delai={(k * 0.29) % 1} estompe={!j.connecte} />
            <span className="ligne-c__pseudo">
              {j.pseudo}
              {!j.connecte && <small>en orbite</small>}
            </span>
            <span className="ligne-c__val" aria-label={`${j.blinks} Blinks`}>
              <Blink largeur={44} />
              {j.blinks}
            </span>
            <span className="ligne-c__val" aria-label={`${j.pieces} pièces`}>
              <Piece taille={40} />
              {j.pieces}
            </span>
            {montrerPret && j.aAgi && <span className="ligne-c__pret">prêt</span>}
            {ps.length > 0 && (
              <div className="pastilles">
                {ps.map((p) => (
                  <span key={p.id} className={`pastille ${p.perte ? "pastille--perte gain perte" : "gain"} ${/^[+−]/.test(p.texte) ? "" : "pastille--info"}`}>
                    {p.texte}
                    {/^[+−]\d/.test(p.texte) && <Piece taille={36} />}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
