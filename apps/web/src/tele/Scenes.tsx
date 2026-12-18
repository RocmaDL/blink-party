"use client";

import { useEffect, useState } from "react";
import type { EtatPublic, IdJoueur } from "@blink/shared";
import { Blink, Mira, Piece, Pion } from "../da";
import type { Scene } from "./mise-en-scene";

function Joueur({ etat, id, taille }: { etat: EtatPublic; id: IdJoueur; taille: number }) {
  const j = etat.joueurs.find((x) => x.id === id);
  if (!j) return null;
  return (
    <div className="scene__pion">
      <span className="bp-etiquette" style={{ ["--joueur" as string]: `var(--j-${j.couleur})` }}>{j.pseudo}</span>
      <Pion astre={j.astre} couleur={j.couleur} taille={taille} />
    </div>
  );
}

function SceneVol({ etat, voleurId, victimeId }: { etat: EtatPublic; voleurId: IdJoueur; victimeId: IdJoueur }) {
  const nom = (id: string) => etat.joueurs.find((j) => j.id === id)?.pseudo ?? "Quelqu’un";
  return (
    <div className="scene__corps">
      <div className="scene__duo">
        <Joueur etat={etat} id={voleurId} taille={240} />
        <div className="scene__pieces" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} style={{ animationDelay: `${[200, 520, 760, 1130, 1380][i]}ms`, display: "block" }}>
              <span className="gain" style={{ animationDelay: `${[200, 520, 760, 1130, 1380][i]}ms`, display: "block" }}>
                <Piece taille={60} />
              </span>
            </span>
          ))}
        </div>
        <div className="scene__pion--surpris"><Joueur etat={etat} id={victimeId} taille={240} /></div>
      </div>
      <p className="t-titre" style={{ fontSize: 80 }}>{nom(voleurId)} chipe des pièces à {nom(victimeId)}</p>
    </div>
  );
}

export function SceneTele({ etat, scene }: { etat: EtatPublic; scene: Scene }) {
  // Le Blink cligne une fois à l’arrivée.
  const [clin, setClin] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setClin(1), 900);
    return () => clearTimeout(id);
  }, []);
  const nom = (id: string) => etat.joueurs.find((j) => j.id === id)?.pseudo ?? "Quelqu’un";
  return (
    <div className="scene" role="status" aria-live="polite">
      {scene.type === "blink_achete" && (
        <div className="scene__corps">
          <div className="blink-grand"><Blink largeur={360} clin={clin} /></div>
          <Joueur etat={etat} id={scene.joueurId} taille={200} />
          <p className="t-titre">{nom(scene.joueurId)} prend le Blink</p>
        </div>
      )}
      {scene.type === "blink_vole" && (
        <div className="scene__corps">
          <Blink largeur={240} clin={clin} />
          <div className="scene__duo">
            <Joueur etat={etat} id={scene.voleurId} taille={220} />
            <Joueur etat={etat} id={scene.victimeId} taille={220} />
          </div>
          <p className="t-titre">{nom(scene.voleurId)} chipe le Blink de {nom(scene.victimeId)}</p>
        </div>
      )}
      {scene.type === "chaos" && (
        <div className="scene__corps">
          <svg className="scene__spirale" viewBox="0 0 120 120" aria-hidden="true">
            <path d="M60 60 m0 -4 a4 4 0 1 1 -4 4 a12 12 0 1 1 12 12 a22 22 0 1 1 -22 -22 a32 32 0 1 1 32 32 a42 42 0 1 1 -42 -42 a52 52 0 1 1 52 52" fill="none" stroke="var(--c-chaos)" strokeWidth="9" strokeLinecap="round" />
          </svg>
          <p className="t-consigne t-doux">Case Chaos pour {nom(scene.joueurId)}</p>
          <p className="t-titre">{scene.libelle}</p>
          <p className="t-consigne" style={{ maxWidth: 1300 }}>{scene.description}</p>
        </div>
      )}
      {scene.type === "generique" && typeof scene.donnees?.voleurId === "string" && typeof scene.donnees?.victimeId === "string" && (
        <SceneVol etat={etat} voleurId={scene.donnees.voleurId} victimeId={scene.donnees.victimeId} />
      )}
      {scene.type === "generique" && !(typeof scene.donnees?.voleurId === "string" && typeof scene.donnees?.victimeId === "string") && (
        <div className="scene__corps">
          <p className="t-titre">{scene.nom}</p>
          {scene.texte && <p className="t-consigne" style={{ maxWidth: 1300 }}>{scene.texte}</p>}
        </div>
      )}
      {scene.type !== "chaos" && (
        <div className="scene__mira" aria-hidden="true">
          <Mira taille={160} />
        </div>
      )}
    </div>
  );
}
