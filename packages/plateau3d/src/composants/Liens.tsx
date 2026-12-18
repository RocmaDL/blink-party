import type { CasePlateau, Plateau } from "@blink/shared";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { COULEURS_DA, versPositionMonde } from "../constantes-3d.js";
import { useAutoDispose } from "../utils/ressources.js";

interface PropsLiens {
  plateau: Plateau;
}

interface SegmentAnneau {
  milieu: THREE.Vector3;
  angleY: number;
  longueur: number;
}

/**
 * Construit le ruban de constellation instancié entre les cases principales de l’anneau
 * (4 draw calls au total : rubans, pointillés lampe à 55 %, disques et flèches de sens).
 */
export function Liens({ plateau }: PropsLiens) {
  const rubansRef = useRef<THREE.InstancedMesh>(null);
  const pointillesRef = useRef<THREE.InstancedMesh>(null);
  const disquesRef = useRef<THREE.InstancedMesh>(null);
  const flechesRef = useRef<THREE.InstancedMesh>(null);

  const { segments, pointilles, geometries, materiaux, jetables } = useMemo(() => {
    const casesParId = new Map<string, CasePlateau>(plateau.cases.map((c) => [c.id, c]));

    // Identifier tous les liens faisant partie d’une navette pour les laisser à Navettes.tsx
    const casesNavettes = new Set<string>();
    for (const lien of plateau.liens) {
      if (lien.navette !== undefined || lien.navetteRetour !== undefined) {
        if (lien.navette !== undefined) casesNavettes.add(lien.vers);
        if (lien.navetteRetour !== undefined) casesNavettes.add(lien.de);
      }
    }

    const listeSegments: SegmentAnneau[] = [];
    const listePointilles: THREE.Vector3[] = [];

    for (const lien of plateau.liens) {
      const estNavette =
        lien.navette !== undefined ||
        lien.navetteRetour !== undefined ||
        (casesNavettes.has(lien.de) && casesNavettes.has(lien.vers));
      if (estNavette) continue;

      const cDe = casesParId.get(lien.de);
      const cVers = casesParId.get(lien.vers);
      if (!cDe || !cVers) continue;

      const depart = versPositionMonde(cDe.x, cDe.y, -0.055);
      const arrivee = versPositionMonde(cVers.x, cVers.y, -0.055);
      const diff = arrivee.clone().sub(depart);
      const longueur = diff.length();
      const milieu = depart.clone().addScaledVector(diff, 0.5).setY(-0.03);
      const angleY = Math.atan2(diff.x, diff.z);

      const nbTirets = Math.max(2, Math.floor(longueur / 0.42));
      for (let i = 1; i < nbTirets; i++) {
        const t = i / nbTirets;
        listePointilles.push(depart.clone().lerp(arrivee, t).setY(-0.032));
      }

      listeSegments.push({ milieu, angleY, longueur });
    }

    // Géométries partagées
    const ruban = new THREE.BoxGeometry(0.56, 0.035, 1);
    const pointille = new THREE.CylinderGeometry(0.048, 0.048, 0.02, 8);
    const disqueFleche = new THREE.CylinderGeometry(0.18, 0.18, 0.028, 16);
    const flecheShape = new THREE.Shape();
    flecheShape.moveTo(0, 0.105);
    flecheShape.lineTo(0.09, -0.072);
    flecheShape.lineTo(0, -0.032);
    flecheShape.lineTo(-0.09, -0.072);
    flecheShape.closePath();
    const fleche = new THREE.ShapeGeometry(flecheShape);
    fleche.rotateX(-Math.PI / 2);

    const matRuban = new THREE.MeshBasicMaterial({ color: COULEURS_DA.releve });
    const matPointille = new THREE.MeshBasicMaterial({
      color: COULEURS_DA.lampe,
      transparent: true,
      opacity: 0.55,
    });
    const matDisque = new THREE.MeshBasicMaterial({ color: COULEURS_DA.lampe });
    const matFleche = new THREE.MeshBasicMaterial({ color: COULEURS_DA.nuit });

    return {
      segments: listeSegments,
      pointilles: listePointilles,
      geometries: { ruban, pointille, disqueFleche, fleche },
      materiaux: { matRuban, matPointille, matDisque, matFleche },
      jetables: [ruban, pointille, disqueFleche, fleche, matRuban, matPointille, matDisque, matFleche],
    };
  }, [plateau]);

  useAutoDispose(jetables);

  useEffect(() => {
    const obj = new THREE.Object3D();

    if (rubansRef.current) {
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i]!;
        obj.position.set(seg.milieu.x, -0.055, seg.milieu.z);
        obj.rotation.set(0, seg.angleY, 0);
        obj.scale.set(1, 1, seg.longueur);
        obj.updateMatrix();
        rubansRef.current.setMatrixAt(i, obj.matrix);
      }
      rubansRef.current.instanceMatrix.needsUpdate = true;
    }

    if (pointillesRef.current) {
      obj.rotation.set(0, 0, 0);
      obj.scale.set(1, 1, 1);
      for (let i = 0; i < pointilles.length; i++) {
        const pt = pointilles[i]!;
        obj.position.copy(pt);
        obj.updateMatrix();
        pointillesRef.current.setMatrixAt(i, obj.matrix);
      }
      pointillesRef.current.instanceMatrix.needsUpdate = true;
    }

    if (disquesRef.current && flechesRef.current) {
      obj.scale.set(1, 1, 1);
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i]!;
        obj.position.copy(seg.milieu);
        obj.rotation.set(0, seg.angleY, 0);
        obj.updateMatrix();
        disquesRef.current.setMatrixAt(i, obj.matrix);

        obj.position.set(seg.milieu.x, seg.milieu.y + 0.018, seg.milieu.z);
        obj.rotation.set(0, seg.angleY + Math.PI, 0);
        obj.updateMatrix();
        flechesRef.current.setMatrixAt(i, obj.matrix);
      }
      disquesRef.current.instanceMatrix.needsUpdate = true;
      flechesRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [segments, pointilles]);

  if (segments.length === 0) return null;

  return (
    <group name="liens-constellation">
      <instancedMesh
        key={`rubans-${segments.length}`}
        ref={rubansRef}
        args={[geometries.ruban, materiaux.matRuban, segments.length]}
        frustumCulled={false}
      />
      {pointilles.length > 0 && (
        <instancedMesh
          key={`pointilles-${pointilles.length}`}
          ref={pointillesRef}
          args={[geometries.pointille, materiaux.matPointille, pointilles.length]}
          frustumCulled={false}
        />
      )}
      <instancedMesh
        key={`disques-${segments.length}`}
        ref={disquesRef}
        args={[geometries.disqueFleche, materiaux.matDisque, segments.length]}
        frustumCulled={false}
      />
      <instancedMesh
        key={`fleches-${segments.length}`}
        ref={flechesRef}
        args={[geometries.fleche, materiaux.matFleche, segments.length]}
        frustumCulled={false}
      />
    </group>
  );
}
