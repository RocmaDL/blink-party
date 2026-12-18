import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { COULEURS_DA } from "../constantes-3d.js";
import type { QualitePlateau3D } from "../types.js";
import { useAutoDispose } from "../utils/ressources.js";

interface PropsPlanete {
  qualite?: QualitePlateau3D;
  reducedMotion: boolean;
}

const ANGLE_MAX_RAD = (4 * Math.PI) / 180; // ±4° sur 3 s (06-plateau-et-cases.md)
const PERIODE_POUSSES_S = 3;

/** Fusionne plusieurs géométries indexées/non-indexées proprement et libère les pièces temporaires. */
function fusionnerEtNettoyer(parties: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalisees = parties.map((g) => (g.index ? g.toNonIndexed() : g));
  const fusion = mergeGeometries(normalisees, false) ?? normalisees[0]!;
  for (const g of parties) g.dispose();
  for (const g of normalisees) {
    if (g !== fusion) g.dispose();
  }
  return fusion;
}

/** Construit les géométries fusionnées de l’arrosoir en orbite (corps + contour nuit + gouttes). */
function creerGeometriesArrosoir(segments: number) {
  const corpsParties: THREE.BufferGeometry[] = [];
  const contourParties: THREE.BufferGeometry[] = [];

  // Cuve cylindrique
  const cuve = new THREE.CylinderGeometry(0.16, 0.19, 0.3, segments);
  corpsParties.push(cuve);
  contourParties.push(new THREE.CylinderGeometry(0.205, 0.235, 0.36, segments));

  // Anse arquée à l’arrière
  const anse = new THREE.TorusGeometry(0.14, 0.026, 6, segments, Math.PI * 1.15);
  anse.rotateZ(-Math.PI * 0.55);
  anse.translate(-0.15, 0.03, 0);
  corpsParties.push(anse);

  const anseContour = new THREE.TorusGeometry(0.14, 0.052, 6, segments, Math.PI * 1.15);
  anseContour.rotateZ(-Math.PI * 0.55);
  anseContour.translate(-0.15, 0.03, 0);
  contourParties.push(anseContour);

  // Bec verseur incliné vers l’avant
  const bec = new THREE.CylinderGeometry(0.026, 0.044, 0.32, 8);
  bec.rotateZ(-0.85);
  bec.translate(0.22, 0.05, 0);
  corpsParties.push(bec);

  const becContour = new THREE.CylinderGeometry(0.05, 0.068, 0.34, 8);
  becContour.rotateZ(-0.85);
  becContour.translate(0.22, 0.05, 0);
  contourParties.push(becContour);

  // Pomme d’arrosage évasée au bout du bec
  const pomme = new THREE.CylinderGeometry(0.065, 0.03, 0.06, 10);
  pomme.rotateZ(-0.85);
  pomme.translate(0.35, 0.14, 0);
  corpsParties.push(pomme);

  const pommeContour = new THREE.CylinderGeometry(0.09, 0.054, 0.08, 10);
  pommeContour.rotateZ(-0.85);
  pommeContour.translate(0.35, 0.14, 0);
  contourParties.push(pommeContour);

  // Deux petites gouttes d’eau statiques à la sortie de la pomme
  const g1 = new THREE.SphereGeometry(0.032, 8, 6);
  g1.scale(0.8, 1.35, 0.8);
  g1.translate(0.42, 0.05, 0.02);
  const g2 = new THREE.SphereGeometry(0.026, 8, 6);
  g2.scale(0.8, 1.35, 0.8);
  g2.translate(0.46, -0.05, -0.02);

  return {
    corps: fusionnerEtNettoyer(corpsParties),
    contour: fusionnerEtNettoyer(contourParties),
    gouttes: fusionnerEtNettoyer([g1, g2]),
  };
}

/** Construit les géométries fusionnées de l’épouvantail-satellite. */
function creerGeometriesEpouvantail(segments: number) {
  const contourParties: THREE.BufferGeometry[] = [];
  const matiereBoisParties: THREE.BufferGeometry[] = [];
  const panneauParties: THREE.BufferGeometry[] = [];
  const chapeauParties: THREE.BufferGeometry[] = [];
  const antenneParties: THREE.BufferGeometry[] = [];

  // Mât vertical et traverse horizontale
  const mat = new THREE.CylinderGeometry(0.036, 0.042, 0.62, 8);
  matiereBoisParties.push(mat);
  contourParties.push(new THREE.CylinderGeometry(0.062, 0.068, 0.66, 8));

  const traverse = new THREE.CylinderGeometry(0.028, 0.028, 0.66, 8);
  traverse.rotateZ(Math.PI / 2);
  traverse.translate(0, 0.06, 0);
  matiereBoisParties.push(traverse);

  const traverseContour = new THREE.CylinderGeometry(0.052, 0.052, 0.7, 8);
  traverseContour.rotateZ(Math.PI / 2);
  traverseContour.translate(0, 0.06, 0);
  contourParties.push(traverseContour);

  // Tête citrouille/paille en ambre
  const tete = new THREE.SphereGeometry(0.11, segments, Math.max(8, Math.floor(segments * 0.75)));
  tete.translate(0, 0.24, 0);

  const teteContour = new THREE.SphereGeometry(0.145, segments, Math.max(8, Math.floor(segments * 0.75)));
  teteContour.translate(0, 0.24, 0);
  contourParties.push(teteContour);

  // Chapeau de paille conique à large bord
  const bordChapeau = new THREE.CylinderGeometry(0.22, 0.22, 0.026, segments);
  bordChapeau.translate(0, 0.33, 0);
  chapeauParties.push(bordChapeau);

  const bordContour = new THREE.CylinderGeometry(0.255, 0.255, 0.048, segments);
  bordContour.translate(0, 0.328, 0);
  contourParties.push(bordContour);

  const coneChapeau = new THREE.ConeGeometry(0.125, 0.16, segments);
  coneChapeau.translate(0, 0.41, 0);
  chapeauParties.push(coneChapeau);

  const coneContour = new THREE.ConeGeometry(0.155, 0.19, segments);
  coneContour.translate(0, 0.415, 0);
  contourParties.push(coneContour);

  // Deux panneaux solaires aux extrémités des bras
  for (const signe of [-1, 1]) {
    const pan = new THREE.BoxGeometry(0.17, 0.26, 0.028);
    pan.translate(signe * 0.36, 0.06, 0);
    panneauParties.push(pan);

    const panContour = new THREE.BoxGeometry(0.21, 0.3, 0.044);
    panContour.translate(signe * 0.36, 0.06, -0.008);
    contourParties.push(panContour);
  }

  // Petite antenne-parabole sommitale
  const tigeAntenne = new THREE.CylinderGeometry(0.014, 0.014, 0.12, 6);
  tigeAntenne.translate(0, 0.52, 0);
  antenneParties.push(tigeAntenne);

  const bouleAntenne = new THREE.SphereGeometry(0.042, 8, 8);
  bouleAntenne.translate(0, 0.59, 0);
  antenneParties.push(bouleAntenne);

  const tigeContour = new THREE.CylinderGeometry(0.032, 0.032, 0.14, 6);
  tigeContour.translate(0, 0.52, 0);
  contourParties.push(tigeContour);

  const bouleContour = new THREE.SphereGeometry(0.066, 8, 8);
  bouleContour.translate(0, 0.59, 0);
  contourParties.push(bouleContour);

  return {
    contour: fusionnerEtNettoyer(contourParties),
    bois: fusionnerEtNettoyer(matiereBoisParties),
    tete,
    chapeau: fusionnerEtNettoyer(chapeauParties),
    panneaux: fusionnerEtNettoyer(panneauParties),
    antenne: fusionnerEtNettoyer(antenneParties),
  };
}

/**
 * Décor central : « Le Potager de Saturne ».
 * Planète labourée, sillons brique/terre, allée en anneau, carottes, pousses animées,
 * arrosoir en orbite et épouvantail-satellite. Une seule animation lente (pousses ±4°, 3 s).
 */
export function Planete({ qualite = "haute", reducedMotion }: PropsPlanete) {
  const poussesRef = useRef<THREE.Group>(null);
  const estBasse = qualite === "basse";

  const { geometries, materiaux, jetables } = useMemo(() => {
    const segSphere = estBasse ? 16 : 26;
    const segTorus = estBasse ? 20 : 34;
    const segRing = estBasse ? 24 : 40;
    const segDetail = estBasse ? 8 : 12;

    // Corps sphérique et contour nuit
    const sphereCorps = new THREE.SphereGeometry(0.95, segSphere, Math.max(12, Math.floor(segSphere * 0.78)));
    const sphereContour = new THREE.SphereGeometry(1.03, segSphere, Math.max(12, Math.floor(segSphere * 0.78)));

    // Sillons de terre labourée autour de la planète
    const sillonHaut = new THREE.TorusGeometry(0.84, 0.055, 6, segTorus);
    const sillonMilieu = new THREE.TorusGeometry(0.96, 0.06, 6, segTorus);
    const sillonBas = new THREE.TorusGeometry(0.76, 0.05, 6, segTorus);

    // Anneau en allée de jardin bleu relevé + bordure nuit
    const anneau = new THREE.RingGeometry(1.3, 1.78, segRing);
    const anneauBord = new THREE.RingGeometry(1.24, 1.84, segRing);

    // Les 3 pousses vertes fusionnées en une géométrie pour le balancement (1 draw call)
    const shapeFeuille = new THREE.Shape();
    shapeFeuille.moveTo(0, 0);
    shapeFeuille.quadraticCurveTo(-0.14, 0.22, 0, 0.44);
    shapeFeuille.quadraticCurveTo(0.14, 0.22, 0, 0);
    const fBase = new THREE.ExtrudeGeometry(shapeFeuille, { depth: 0.03, bevelEnabled: false });
    fBase.translate(0, 0, -0.015);

    const fGauche = fBase.clone();
    fGauche.rotateZ(0.25);
    fGauche.translate(-0.28, -0.05, 0.08);
    const fCentre = fBase.clone();
    fCentre.scale(1.18, 1.18, 1.18);
    fCentre.translate(0, 0.02, 0);
    const fDroite = fBase.clone();
    fDroite.rotateZ(-0.25);
    fDroite.translate(0.28, -0.05, -0.06);
    fBase.dispose();
    const pousses = fusionnerEtNettoyer([fGauche, fCentre, fDroite]);

    // Carottes plantées dans l’anneau, fusionnées en 2 géométries (racines + fanes)
    const positionsCarottes: ReadonlyArray<readonly [number, number]> = estBasse
      ? [
          [1.52, 0.3],
          [-1.48, -0.25],
        ]
      : [
          [1.52, 0.3],
          [-1.48, -0.25],
          [0.55, 1.44],
          [-0.7, 1.38],
        ];
    const carottesParties: THREE.BufferGeometry[] = [];
    const fanesParties: THREE.BufferGeometry[] = [];
    for (const [cx, cz] of positionsCarottes) {
      const c = new THREE.ConeGeometry(0.068, 0.23, 8);
      c.rotateX(Math.PI);
      c.translate(cx, 0.06, cz);
      carottesParties.push(c);

      const f = new THREE.ConeGeometry(0.058, 0.15, 7);
      f.translate(cx, 0.2, cz);
      fanesParties.push(f);
    }
    const carottes = fusionnerEtNettoyer(carottesParties);
    const fanes = fusionnerEtNettoyer(fanesParties);

    // Arrosoir en orbite et épouvantail-satellite
    const arrosoir = creerGeometriesArrosoir(segDetail);
    const epouvantail = creerGeometriesEpouvantail(segDetail);

    const mats = {
      nuitContour: new THREE.MeshBasicMaterial({ color: COULEURS_DA.nuit, side: THREE.BackSide }),
      nuitDouble: new THREE.MeshBasicMaterial({ color: COULEURS_DA.nuit, side: THREE.DoubleSide }),
      nuit: new THREE.MeshBasicMaterial({ color: COULEURS_DA.nuit }),
      ambre: new THREE.MeshBasicMaterial({ color: COULEURS_DA.decorAmbre }),
      terre: new THREE.MeshBasicMaterial({ color: COULEURS_DA.decorTerre }),
      braise: new THREE.MeshBasicMaterial({ color: COULEURS_DA.decorBraise }),
      allee: new THREE.MeshBasicMaterial({ color: COULEURS_DA.decorAllee, side: THREE.DoubleSide }),
      pousse: new THREE.MeshBasicMaterial({ color: COULEURS_DA.decorPousse }),
      arrosoir: new THREE.MeshBasicMaterial({ color: COULEURS_DA.brume }),
      goutte: new THREE.MeshBasicMaterial({ color: COULEURS_DA.navetteActive }),
      panneau: new THREE.MeshBasicMaterial({ color: COULEURS_DA.trait }),
    };

    const geos = {
      sphereCorps,
      sphereContour,
      sillonHaut,
      sillonMilieu,
      sillonBas,
      anneau,
      anneauBord,
      pousses,
      carottes,
      fanes,
      arrosoir,
      epouvantail,
    };

    const listeJetables = [
      sphereCorps,
      sphereContour,
      sillonHaut,
      sillonMilieu,
      sillonBas,
      anneau,
      anneauBord,
      pousses,
      carottes,
      fanes,
      arrosoir.corps,
      arrosoir.contour,
      arrosoir.gouttes,
      epouvantail.contour,
      epouvantail.bois,
      epouvantail.tete,
      epouvantail.chapeau,
      epouvantail.panneaux,
      epouvantail.antenne,
      ...Object.values(mats),
    ];

    return { geometries: geos, materiaux: mats, jetables: listeJetables };
  }, [estBasse]);

  useAutoDispose(jetables);

  const animPoussesActive = qualite === "haute" && !reducedMotion;

  useFrame(({ clock }) => {
    if (!poussesRef.current) return;
    if (!animPoussesActive) {
      if (poussesRef.current.rotation.z !== 0) poussesRef.current.rotation.z = 0;
      return;
    }
    const t = clock.elapsedTime;
    poussesRef.current.rotation.z = Math.sin((t / PERIODE_POUSSES_S) * Math.PI * 2) * ANGLE_MAX_RAD;
  });

  return (
    <group name="planete-potager-saturne" position={[0, -0.95, 0]} scale={1.18}>
      {/* Sphère principale en terre labourée */}
      <mesh geometry={geometries.sphereContour} material={materiaux.nuitContour} />
      <mesh geometry={geometries.sphereCorps} material={materiaux.ambre} />

      {/* Sillons brique / terre */}
      <mesh
        geometry={geometries.sillonHaut}
        material={materiaux.braise}
        position={[0, 0.44, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      />
      <mesh
        geometry={geometries.sillonMilieu}
        material={materiaux.terre}
        position={[0, 0.04, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      />
      <mesh
        geometry={geometries.sillonBas}
        material={materiaux.braise}
        position={[0, -0.58, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      />

      {/* Anneau en allée de jardin inclinée + carottes fusionnées */}
      <group rotation={[0.14, 0, -0.14]}>
        <mesh
          geometry={geometries.anneauBord}
          material={materiaux.nuitDouble}
          position={[0, -0.015, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
        <mesh
          geometry={geometries.anneau}
          material={materiaux.allee}
          rotation={[-Math.PI / 2, 0, 0]}
        />
        <mesh geometry={geometries.carottes} material={materiaux.terre} />
        <mesh geometry={geometries.fanes} material={materiaux.pousse} />
      </group>

      {/* Arrosoir en orbite (silhouettes aplats statiques) */}
      <group name="arrosoir-orbite" position={[-1.92, 0.42, 0.52]} rotation={[0.18, 0.35, -0.42]}>
        <mesh geometry={geometries.arrosoir.contour} material={materiaux.nuit} />
        <mesh geometry={geometries.arrosoir.corps} material={materiaux.arrosoir} />
        <mesh geometry={geometries.arrosoir.gouttes} material={materiaux.goutte} />
      </group>

      {/* Épouvantail-satellite en orbite */}
      <group name="epouvantail-satellite" position={[1.82, 0.48, 0.86]} rotation={[-0.18, -0.25, 0.14]}>
        <mesh geometry={geometries.epouvantail.contour} material={materiaux.nuit} />
        <mesh geometry={geometries.epouvantail.bois} material={materiaux.terre} />
        <mesh geometry={geometries.epouvantail.tete} material={materiaux.ambre} />
        <mesh geometry={geometries.epouvantail.chapeau} material={materiaux.braise} />
        <mesh geometry={geometries.epouvantail.panneaux} material={materiaux.panneau} />
        <mesh geometry={geometries.epouvantail.antenne} material={materiaux.arrosoir} />
      </group>

      {/* Seule animation lente du décor : les pousses vertes se balancent de ±4° en 3 s */}
      <group ref={poussesRef} position={[0, 0.9, 0]}>
        <mesh geometry={geometries.pousses} material={materiaux.pousse} />
      </group>
    </group>
  );
}
