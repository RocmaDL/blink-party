import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { COULEURS_DA } from "../constantes-3d.js";
import type { QualitePlateau3D } from "../types.js";
import { useAutoDispose } from "../utils/ressources.js";

interface PropsCiel {
  qualite: QualitePlateau3D;
  reducedMotion: boolean;
}

interface EtoileDonnees {
  x: number;
  y: number;
  z: number;
  rayon: number;
  phase: number;
  duree: number;
}

const NB_ETOILES_HAUTE = 140;
const NB_ETOILES_BASSE = 60;
const NB_SCINTILLANTES_HAUTE = 40;
const NB_HUIT_RAIS_HAUTE = 6;
const NB_HUIT_RAIS_BASSE = 3;

/** Générateur pseudo-aléatoire déterministe pour éviter tout décalage entre rendus. */
function creerRng(graine: number): () => number {
  let s = graine >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Crée une géométrie d’étoile à huit rais (règle DA : jamais 5 ni 4 branches). */
function creerGeometrieEtoileHuitRais(): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  const pointes = 8;
  const rExt = 0.22;
  const rInt = 0.065;
  for (let i = 0; i < pointes * 2; i++) {
    const a = (i / (pointes * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? rExt : rInt;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

/**
 * Fond outremer et champ d’étoiles instancié (140 étoiles max en haute qualité, 60 en basse qualité).
 */
export function Ciel({ qualite, reducedMotion }: PropsCiel) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const meshHuitRaisRef = useRef<THREE.InstancedMesh>(null);
  const objetTmp = useMemo(() => new THREE.Object3D(), []);

  const estBasse = qualite === "basse";
  const nbEtoiles = estBasse ? NB_ETOILES_BASSE : NB_ETOILES_HAUTE;
  const nbHuitRais = estBasse ? NB_HUIT_RAIS_BASSE : NB_HUIT_RAIS_HAUTE;

  const { geometrieEtoile, materiauEtoile, geomHuitRais, etoiles, etoilesHuitRais, jetables } =
    useMemo(() => {
      const rng = creerRng(31122026);
      const liste: EtoileDonnees[] = [];

      for (let i = 0; i < nbEtoiles; i++) {
        // Répartition large couvrant tout le cône de la caméra fixe
        const x = (rng() - 0.5) * 44;
        const z = (rng() - 0.5) * 34 - 2;
        const y = -3.8 - rng() * 2.5;
        const rayon = 0.035 + rng() * 0.065;
        liste.push({
          x,
          y,
          z,
          rayon,
          phase: rng() * Math.PI * 2,
          duree: 3.3 + rng() * 4.5, // Délais irréguliers entre 3,3 s et 7,8 s
        });
      }

      const huitRais: Array<{ x: number; y: number; z: number; echelle: number }> = [];
      for (let i = 0; i < nbHuitRais; i++) {
        huitRais.push({
          x: (rng() - 0.5) * 30,
          y: -3.2 - rng() * 1.5,
          z: (rng() - 0.5) * 22 - 1,
          echelle: 0.7 + rng() * 0.65,
        });
      }

      const geo = new THREE.CircleGeometry(1, estBasse ? 6 : 10);
      geo.rotateX(-Math.PI / 2 + 0.54); // Orienté vers la caméra inclinée
      const mat = new THREE.MeshBasicMaterial({
        color: COULEURS_DA.lampe,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      });

      const geo8 = creerGeometrieEtoileHuitRais();
      geo8.rotateX(-Math.PI / 2 + 0.54);

      return {
        geometrieEtoile: geo,
        materiauEtoile: mat,
        geomHuitRais: geo8,
        etoiles: liste,
        etoilesHuitRais: huitRais,
        jetables: [geo, mat, geo8],
      };
    }, [estBasse, nbEtoiles, nbHuitRais]);

  useAutoDispose(jetables);

  // Initialise les matrices d’étoiles et d’étoiles à 8 rais au montage / changement de qualité
  useEffect(() => {
    const mesh = meshRef.current;
    if (mesh) {
      for (let i = 0; i < etoiles.length; i++) {
        const e = etoiles[i]!;
        objetTmp.position.set(e.x, e.y, e.z);
        objetTmp.scale.setScalar(e.rayon);
        objetTmp.updateMatrix();
        mesh.setMatrixAt(i, objetTmp.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    const mesh8 = meshHuitRaisRef.current;
    if (mesh8) {
      for (let i = 0; i < etoilesHuitRais.length; i++) {
        const e = etoilesHuitRais[i]!;
        objetTmp.position.set(e.x, e.y, e.z);
        objetTmp.scale.setScalar(e.echelle);
        objetTmp.updateMatrix();
        mesh8.setMatrixAt(i, objetTmp.matrix);
      }
      mesh8.instanceMatrix.needsUpdate = true;
    }
  }, [etoiles, etoilesHuitRais, objetTmp]);

  const scintillementActif = qualite === "haute" && !reducedMotion;

  useFrame(({ clock }) => {
    if (!scintillementActif) return;
    const mesh = meshRef.current;
    if (!mesh) return;

    const t = clock.elapsedTime;
    const nbScint = Math.min(NB_SCINTILLANTES_HAUTE, etoiles.length);
    for (let i = 0; i < nbScint; i++) {
      const e = etoiles[i]!;
      const onde = 0.5 + 0.5 * Math.sin((t / e.duree) * Math.PI * 2 + e.phase);
      const echelle = e.rayon * (0.45 + 0.85 * onde);
      objetTmp.position.set(e.x, e.y, e.z);
      objetTmp.scale.setScalar(echelle);
      objetTmp.updateMatrix();
      mesh.setMatrixAt(i, objetTmp.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group name="ciel">
      <color attach="background" args={[COULEURS_DA.outremer]} />
      <instancedMesh
        key={`etoiles-${nbEtoiles}`}
        ref={meshRef}
        args={[geometrieEtoile, materiauEtoile, nbEtoiles]}
        frustumCulled={false}
      />
      <instancedMesh
        key={`huit-rais-${nbHuitRais}`}
        ref={meshHuitRaisRef}
        args={[geomHuitRais, materiauEtoile, nbHuitRais]}
        frustumCulled={false}
      />
    </group>
  );
}
