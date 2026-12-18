"use client";

import {
  PLATEAU_ANNEAU_NAVETTES,
  type CasePlateau,
  type EtatPublic,
  type Evenement,
  type IdCase,
  type JoueurPublic,
  type Plateau,
} from "@blink/shared";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Blink } from "./composants/Blink.js";
import { Cases } from "./composants/Cases.js";
import { Ciel } from "./composants/Ciel.js";
import { PanneauCasePartagee } from "./composants/Etiquette.js";
import { Liens } from "./composants/Liens.js";
import { Navettes } from "./composants/Navettes.js";
import { Pion } from "./composants/Pion.js";
import { Planete } from "./composants/Planete.js";
import { CAMERA_CIBLE, CAMERA_FOV, CAMERA_POSITION } from "./constantes-3d.js";
import { useFileEvenements } from "./hooks/useFileEvenements.js";
import type { PropsPlateau3D, QualitePlateau3D } from "./types.js";
import { useReducedMotion } from "./utils/reduced-motion.js";
import { acquerirRessourcesPlateau } from "./utils/ressources.js";

/**
 * Maintient la caméra fixe légèrement inclinée sur le plateau complet,
 * en ajustant le zoom uniquement si le conteneur devient plus étroit qu’un carré.
 */
function CameraFixe() {
  const { camera, size } = useThree();

  useEffect(() => {
    camera.position.set(CAMERA_POSITION[0], CAMERA_POSITION[1], CAMERA_POSITION[2]);
    camera.lookAt(CAMERA_CIBLE[0], CAMERA_CIBLE[1], CAMERA_CIBLE[2]);

    const ratio = size.height > 0 ? size.width / size.height : 16 / 9;
    camera.zoom = ratio < 1.15 ? Math.max(0.65, ratio / 1.15) : 0.86;
    camera.updateProjectionMatrix();
  }, [camera, size.height, size.width]);

  return null;
}

const ETIREMENT_X = 1.36;

function plateauPourAffichage(plateau: Plateau): Plateau {
  const casesNavettes = new Set<string>();
  for (const lien of plateau.liens) {
    if (lien.navette !== undefined) casesNavettes.add(lien.vers);
    if (lien.navetteRetour !== undefined) casesNavettes.add(lien.de);
  }

  return {
    ...plateau,
    cases: plateau.cases.map((c) => {
      const k = casesNavettes.has(c.id) ? 1.52 : 1;
      // Étirement horizontal : le plateau remplit la zone large (16/9) à gauche du classement.
      return { ...c, x: 0.5 + (c.x - 0.5) * k * ETIREMENT_X, y: 0.5 + (c.y - 0.5) * k };
    }),
  };
}

interface PropsScenePlateau {
  etat: EtatPublic;
  plateau: Plateau;
  evenements: readonly Evenement[] | undefined;
  onEvenementsJoues: ((ids: string[]) => void) | undefined;
  qualite: QualitePlateau3D;
  reducedMotion: boolean;
}

function ScenePlateau({
  etat,
  plateau,
  evenements,
  onEvenementsJoues,
  qualite,
  reducedMotion,
}: PropsScenePlateau) {
  const {
    etatAnimRef,
    popupsActifs,
    blinksVolesActifs,
    caseBlinkOverride,
    positionsEffectives,
    avancerAnimations,
  } = useFileEvenements(etat, evenements, onEvenementsJoues, reducedMotion);

  useFrame((_, delta) => {
    avancerAnimations(delta);
  });

  const plateauAffichage = useMemo(() => plateauPourAffichage(plateau), [plateau]);
  const casesParId = useMemo(
    () => new Map<string, CasePlateau>(plateauAffichage.cases.map((c) => [c.id, c])),
    [plateauAffichage.cases]
  );

  // Regroupe les joueurs partageant une même case selon leurs positions effectives
  const groupesParCase = useMemo(() => {
    const map = new Map<IdCase, JoueurPublic[]>();
    for (const j of etat.joueurs) {
      const pos = positionsEffectives[j.id] ?? j.position;
      if (!pos) continue;
      const liste = map.get(pos) ?? [];
      liste.push(j);
      map.set(pos, liste);
    }
    return map;
  }, [etat.joueurs, positionsEffectives]);

  const casesPartageesNombreuses = useMemo(() => {
    const res: Array<{ donneesCase: CasePlateau; occupants: JoueurPublic[] }> = [];
    for (const [idCase, occupants] of groupesParCase.entries()) {
      if (occupants.length < 4) continue;
      const donneesCase = casesParId.get(idCase);
      if (donneesCase) {
        res.push({ donneesCase, occupants });
      }
    }
    return res;
  }, [groupesParCase, casesParId]);

  const popupsParJoueur = useMemo(() => {
    return new Map(popupsActifs.map((p) => [p.joueurId, p]));
  }, [popupsActifs]);

  const caseBlinkCourante = caseBlinkOverride ?? etat.plateau.caseBlink;

  return (
    <>
      <CameraFixe />
      <Ciel qualite={qualite} reducedMotion={reducedMotion} />
      <Planete qualite={qualite} reducedMotion={reducedMotion} />
      <Liens plateau={plateauAffichage} />
      <Navettes plateau={plateauAffichage} navetteOuverte={etat.plateau.navetteOuverte} qualite={qualite} />
      <Cases
        plateau={plateauAffichage}
        caseBlink={caseBlinkCourante}
        etatAnimRef={etatAnimRef}
        qualite={qualite}
        reducedMotion={reducedMotion}
      />
      <Blink
        etat={etat}
        plateau={plateauAffichage}
        etatAnimRef={etatAnimRef}
        blinksVolesActifs={blinksVolesActifs}
        qualite={qualite}
        reducedMotion={reducedMotion}
      />

      <group name="pions">
        {etat.joueurs.map((joueur) => {
          const pos = positionsEffectives[joueur.id] ?? joueur.position;
          const occupants = pos ? (groupesParCase.get(pos) ?? []) : [];
          const indexSurCase = Math.max(
            0,
            occupants.findIndex((o) => o.id === joueur.id)
          );
          return (
            <Pion
              key={joueur.id}
              joueur={joueur}
              estCapitaine={joueur.id === etat.capitaineId}
              indexSurCase={indexSurCase}
              totalSurCase={occupants.length}
              casesParId={casesParId}
              etatAnimRef={etatAnimRef}
              popupPieces={popupsParJoueur.get(joueur.id)}
              qualite={qualite}
              reducedMotion={reducedMotion}
            />
          );
        })}
      </group>

      {casesPartageesNombreuses.map(({ donneesCase, occupants }) => (
        <PanneauCasePartagee
          key={donneesCase.id}
          donneesCase={donneesCase}
          occupants={occupants}
          capitaineId={etat.capitaineId}
        />
      ))}
    </>
  );
}

/**
 * Plateau 3D principal de Blink Party dans le style « Ciel de poche ».
 * Conçu pour la télé (1920×1080, lisible à 3 m, caméra fixe, DPR plafonné à 1 en basse qualité et 1,5 en haute).
 */
export function Plateau3D({
  etat,
  plateau = PLATEAU_ANNEAU_NAVETTES,
  evenements,
  onEvenementsJoues,
  cheminAssets: _cheminAssets = "/da",
  qualite = "haute",
  className,
}: PropsPlateau3D) {
  const reducedMotion = useReducedMotion();

  // Gère le cycle de vie des caches de géométries, matériaux et CanvasTexture partagés
  useEffect(() => acquerirRessourcesPlateau(), []);

  return (
    <div
      className={className}
      style={
        className
          ? { position: "relative" }
          : { width: "100%", height: "100%", position: "relative" }
      }
    >
      <Canvas
        dpr={qualite === "basse" ? 1 : [1, 1.5]}
        gl={{
          antialias: qualite !== "basse",
          powerPreference: "high-performance",
        }}
        camera={{
          position: [CAMERA_POSITION[0], CAMERA_POSITION[1], CAMERA_POSITION[2]],
          fov: CAMERA_FOV,
          near: 0.5,
          far: 120,
        }}
      >
        <ScenePlateau
          etat={etat}
          plateau={plateau}
          evenements={evenements}
          onEvenementsJoues={onEvenementsJoues}
          qualite={qualite}
          reducedMotion={reducedMotion}
        />
      </Canvas>
    </div>
  );
}
