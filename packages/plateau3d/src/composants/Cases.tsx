import type { CasePlateau, IdCase, Plateau, TypeCase } from "@blink/shared";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  COULEURS_DA,
  DUREES_MS,
  HAUTEUR_CASE,
  RAYON_CASE,
  RAYON_CASE_BLINK,
  versPositionMonde,
} from "../constantes-3d.js";
import type { EtatAnimationsPlateau, QualitePlateau3D } from "../types.js";
import { obtenirGeometriesCase } from "../utils/geometries.js";
import { enregistrerNettoyageCache, useAutoDispose } from "../utils/ressources.js";
import { obtenirTextureCase } from "../utils/textures.js";

interface PropsCases {
  plateau: Plateau;
  caseBlink: IdCase;
  etatAnimRef: React.MutableRefObject<EtatAnimationsPlateau>;
  qualite?: QualitePlateau3D;
  reducedMotion: boolean;
}

const COULEUR_PAR_TYPE: Record<TypeCase, string> = {
  bleue: COULEURS_DA.caseBleue,
  rouge: COULEURS_DA.store,
  boutique: COULEURS_DA.boutique,
  chaos: COULEURS_DA.chaos,
  cadeau: COULEURS_DA.cadeau,
  vol_blink: COULEURS_DA.volBlink,
  blink: COULEURS_DA.blink,
};

const cacheMateriauxCorpsCase = new Map<TypeCase, THREE.MeshBasicMaterial>();
const cacheMateriauxSymboleCase = new Map<TypeCase, THREE.MeshBasicMaterial>();

enregistrerNettoyageCache(() => {
  for (const mat of cacheMateriauxCorpsCase.values()) mat.dispose();
  cacheMateriauxCorpsCase.clear();
  for (const mat of cacheMateriauxSymboleCase.values()) mat.dispose();
  cacheMateriauxSymboleCase.clear();
});

function obtenirMateriauCorpsCase(typeCase: TypeCase): THREE.MeshBasicMaterial {
  const existant = cacheMateriauxCorpsCase.get(typeCase);
  if (existant) return existant;
  const mat = new THREE.MeshBasicMaterial({ color: COULEUR_PAR_TYPE[typeCase] });
  cacheMateriauxCorpsCase.set(typeCase, mat);
  return mat;
}

function obtenirMateriauSymboleCase(typeCase: TypeCase): THREE.MeshBasicMaterial {
  const existant = cacheMateriauxSymboleCase.get(typeCase);
  if (existant) return existant;
  const tex = obtenirTextureCase(typeCase);
  const mat = new THREE.MeshBasicMaterial({
    map: tex ?? undefined,
    transparent: true,
    alphaTest: 0.05,
    depthWrite: false,
  });
  cacheMateriauxSymboleCase.set(typeCase, mat);
  return mat;
}

interface EntreeCaseInstanciee {
  donnees: CasePlateau;
  position: THREE.Vector3;
  typeEffectif: TypeCase;
  indexDansLot: number;
  hauteurSommet: number;
}

interface LotParType {
  typeEffectif: TypeCase;
  cases: EntreeCaseInstanciee[];
  geomContour: THREE.BufferGeometry;
  geomCorps: THREE.BufferGeometry;
  geomSymbole: THREE.BufferGeometry;
  matCorps: THREE.MeshBasicMaterial;
  matSymbole: THREE.MeshBasicMaterial;
}

interface RefsLot {
  contour: THREE.InstancedMesh | null;
  corps: THREE.InstancedMesh | null;
  symbole: THREE.InstancedMesh | null;
}

/**
 * Affiche les cases du plateau regroupées par type via InstancedMesh pour limiter les draw calls.
 * Les 8 rayons de la case Blink sont fusionnés en une seule géométrie.
 */
export function Cases({
  plateau,
  caseBlink,
  etatAnimRef,
  qualite = "haute",
  reducedMotion,
}: PropsCases) {
  const rayonsRef = useRef<THREE.Mesh>(null);
  const emplacementsRef = useRef<THREE.InstancedMesh>(null);
  const refsLotsRef = useRef<Map<TypeCase, RefsLot>>(new Map());
  const objTmp = useMemo(() => new THREE.Object3D(), []);

  const partages = useMemo(() => {
    const materiauContour = new THREE.MeshBasicMaterial({ color: COULEURS_DA.nuit });
    const materiauRayon = new THREE.MeshBasicMaterial({ color: COULEURS_DA.blink });
    const materiauEmplacement = new THREE.MeshBasicMaterial({
      color: COULEURS_DA.brume,
      transparent: true,
      opacity: 0.45,
    });

    const geomSymbole = new THREE.PlaneGeometry(RAYON_CASE * 1.92, RAYON_CASE * 1.92);
    const geomSymboleBlink = new THREE.PlaneGeometry(RAYON_CASE_BLINK * 1.85, RAYON_CASE_BLINK * 1.85);
    const geomEmplacement = new THREE.RingGeometry(RAYON_CASE * 1.15, RAYON_CASE * 1.27, 24);

    // Fusionne les 8 rayons jaunes autour de la case Blink en 1 seul draw call
    const rayonsParties: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const g = new THREE.BoxGeometry(0.24, 0.055, 0.095);
      g.rotateY(-angle);
      g.translate(
        Math.cos(angle) * (RAYON_CASE_BLINK + 0.22),
        0,
        Math.sin(angle) * (RAYON_CASE_BLINK + 0.22)
      );
      rayonsParties.push(g);
    }
    const geomRayonsFusionnes = mergeGeometries(rayonsParties, false) ?? rayonsParties[0]!;
    for (const g of rayonsParties) g.dispose();

    return {
      materiauContour,
      materiauRayon,
      materiauEmplacement,
      geomSymbole,
      geomSymboleBlink,
      geomRayonsFusionnes,
      geomEmplacement,
      jetables: [
        materiauContour,
        materiauRayon,
        materiauEmplacement,
        geomSymbole,
        geomSymboleBlink,
        geomRayonsFusionnes,
        geomEmplacement,
      ],
    };
  }, []);

  useAutoDispose(partages.jetables);

  const { lots, entrees, emplacementsInactifs, positionCaseBlink } = useMemo(() => {
    const parType = new Map<TypeCase, EntreeCaseInstanciee[]>();
    const toutesEntrees: EntreeCaseInstanciee[] = [];
    const inactifs: THREE.Vector3[] = [];
    let posBlink: THREE.Vector3 | null = null;

    for (const c of plateau.cases) {
      const estBlink = c.id === caseBlink;
      const typeEffectif: TypeCase = estBlink ? "blink" : c.type;
      const pos = versPositionMonde(c.x, c.y, 0);
      const hauteurSommet = (estBlink ? HAUTEUR_CASE * 1.15 : HAUTEUR_CASE) / 2 + 0.008;

      if (estBlink) {
        posBlink = pos;
      } else if (c.emplacementBlink) {
        inactifs.push(pos);
      }

      const liste = parType.get(typeEffectif) ?? [];
      const entree: EntreeCaseInstanciee = {
        donnees: c,
        position: pos,
        typeEffectif,
        indexDansLot: liste.length,
        hauteurSommet,
      };
      liste.push(entree);
      parType.set(typeEffectif, liste);
      toutesEntrees.push(entree);
    }

    const listeLots: LotParType[] = [];
    for (const [typeEffectif, cases] of parType.entries()) {
      const geomCase = obtenirGeometriesCase(typeEffectif);
      listeLots.push({
        typeEffectif,
        cases,
        geomContour: geomCase.contour,
        geomCorps: geomCase.corps,
        geomSymbole: typeEffectif === "blink" ? partages.geomSymboleBlink : partages.geomSymbole,
        matCorps: obtenirMateriauCorpsCase(typeEffectif),
        matSymbole: obtenirMateriauSymboleCase(typeEffectif),
      });
    }

    return {
      lots: listeLots,
      entrees: toutesEntrees,
      emplacementsInactifs: inactifs,
      positionCaseBlink: posBlink,
    };
  }, [plateau.cases, caseBlink, partages.geomSymbole, partages.geomSymboleBlink]);

  const echellesPrecedentesRef = useRef<Float32Array>(new Float32Array(0));

  // Initialise toutes les matrices d’instances
  useEffect(() => {
    echellesPrecedentesRef.current = new Float32Array(entrees.length).fill(1);

    for (const lot of lots) {
      const refs = refsLotsRef.current.get(lot.typeEffectif);
      if (!refs) continue;
      for (let i = 0; i < lot.cases.length; i++) {
        const e = lot.cases[i]!;
        // Contour
        if (refs.contour) {
          objTmp.position.set(e.position.x, -0.008, e.position.z);
          objTmp.rotation.set(0, 0, 0);
          objTmp.scale.setScalar(1);
          objTmp.updateMatrix();
          refs.contour.setMatrixAt(i, objTmp.matrix);
        }
        // Corps
        if (refs.corps) {
          objTmp.position.set(e.position.x, 0, e.position.z);
          objTmp.rotation.set(0, 0, 0);
          objTmp.scale.setScalar(1);
          objTmp.updateMatrix();
          refs.corps.setMatrixAt(i, objTmp.matrix);
        }
        // Symbole
        if (refs.symbole) {
          objTmp.position.set(e.position.x, e.hauteurSommet, e.position.z);
          objTmp.rotation.set(-Math.PI / 2, 0, 0);
          objTmp.scale.setScalar(1);
          objTmp.updateMatrix();
          refs.symbole.setMatrixAt(i, objTmp.matrix);
        }
      }
      if (refs.contour) refs.contour.instanceMatrix.needsUpdate = true;
      if (refs.corps) refs.corps.instanceMatrix.needsUpdate = true;
      if (refs.symbole) refs.symbole.instanceMatrix.needsUpdate = true;
    }

    if (emplacementsRef.current) {
      objTmp.rotation.set(-Math.PI / 2, 0, 0);
      objTmp.scale.setScalar(1);
      for (let i = 0; i < emplacementsInactifs.length; i++) {
        const pos = emplacementsInactifs[i]!;
        objTmp.position.set(pos.x, -0.02, pos.z);
        objTmp.updateMatrix();
        emplacementsRef.current.setMatrixAt(i, objTmp.matrix);
      }
      emplacementsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [lots, entrees.length, emplacementsInactifs, objTmp]);

  const rotationRayonsActive = qualite === "haute" && !reducedMotion;

  useFrame(({ clock }) => {
    // Rotation lente des 8 rayons sur la case Blink active (1 tour en 12 s, coupée en basse qualité)
    if (rayonsRef.current && rotationRayonsActive) {
      rayonsRef.current.rotation.y = -(clock.elapsedTime * Math.PI * 2) / 12;
    }

    const anim = etatAnimRef.current;
    const echelles = echellesPrecedentesRef.current;
    let lotsModifies: Set<TypeCase> | null = null;

    for (let i = 0; i < entrees.length; i++) {
      const e = entrees[i]!;
      let cibleEchelle = 1;
      const pulseDebut = anim.pulsesCases[e.donnees.id];
      if (pulseDebut !== undefined && !reducedMotion) {
        const ecoule = anim.horlogeMs - pulseDebut;
        if (ecoule >= 0 && ecoule < DUREES_MS.pulseCasePassage) {
          cibleEchelle = 1 + Math.sin((ecoule / DUREES_MS.pulseCasePassage) * Math.PI) * 0.14;
        }
      }

      if (echelles[i] === cibleEchelle) continue;
      echelles[i] = cibleEchelle;

      const refs = refsLotsRef.current.get(e.typeEffectif);
      if (!refs) continue;

      if (refs.contour) {
        objTmp.position.set(e.position.x, -0.008 * cibleEchelle, e.position.z);
        objTmp.rotation.set(0, 0, 0);
        objTmp.scale.setScalar(cibleEchelle);
        objTmp.updateMatrix();
        refs.contour.setMatrixAt(e.indexDansLot, objTmp.matrix);
      }
      if (refs.corps) {
        objTmp.position.set(e.position.x, 0, e.position.z);
        objTmp.rotation.set(0, 0, 0);
        objTmp.scale.setScalar(cibleEchelle);
        objTmp.updateMatrix();
        refs.corps.setMatrixAt(e.indexDansLot, objTmp.matrix);
      }
      if (refs.symbole) {
        objTmp.position.set(e.position.x, e.hauteurSommet * cibleEchelle, e.position.z);
        objTmp.rotation.set(-Math.PI / 2, 0, 0);
        objTmp.scale.setScalar(cibleEchelle);
        objTmp.updateMatrix();
        refs.symbole.setMatrixAt(e.indexDansLot, objTmp.matrix);
      }

      if (!lotsModifies) lotsModifies = new Set();
      lotsModifies.add(e.typeEffectif);
    }

    if (lotsModifies) {
      for (const t of lotsModifies) {
        const refs = refsLotsRef.current.get(t);
        if (refs?.contour) refs.contour.instanceMatrix.needsUpdate = true;
        if (refs?.corps) refs.corps.instanceMatrix.needsUpdate = true;
        if (refs?.symbole) refs.symbole.instanceMatrix.needsUpdate = true;
      }
    }
  });

  const obtenirRefLot = (t: TypeCase): RefsLot => {
    let refs = refsLotsRef.current.get(t);
    if (!refs) {
      refs = { contour: null, corps: null, symbole: null };
      refsLotsRef.current.set(t, refs);
    }
    return refs;
  };

  return (
    <group name="cases">
      {lots.map((lot) => {
        const refs = obtenirRefLot(lot.typeEffectif);
        const count = lot.cases.length;
        return (
          <group key={`${lot.typeEffectif}-${count}`}>
            <instancedMesh
              ref={(el) => {
                refs.contour = el;
              }}
              args={[lot.geomContour, partages.materiauContour, count]}
              frustumCulled={false}
            />
            <instancedMesh
              ref={(el) => {
                refs.corps = el;
              }}
              args={[lot.geomCorps, lot.matCorps, count]}
              frustumCulled={false}
            />
            <instancedMesh
              ref={(el) => {
                refs.symbole = el;
              }}
              args={[lot.geomSymbole, lot.matSymbole, count]}
              frustumCulled={false}
            />
          </group>
        );
      })}

      {emplacementsInactifs.length > 0 && (
        <instancedMesh
          key={`emplacements-${emplacementsInactifs.length}`}
          ref={emplacementsRef}
          args={[partages.geomEmplacement, partages.materiauEmplacement, emplacementsInactifs.length]}
          frustumCulled={false}
        />
      )}

      {positionCaseBlink && (
        <mesh
          ref={rayonsRef}
          geometry={partages.geomRayonsFusionnes}
          material={partages.materiauRayon}
          position={[positionCaseBlink.x, 0.015, positionCaseBlink.z]}
        />
      )}
    </group>
  );
}
