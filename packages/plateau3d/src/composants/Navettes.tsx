import type { CasePlateau, Plateau } from "@blink/shared";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { COULEURS_DA, versPositionMonde } from "../constantes-3d.js";
import type { QualitePlateau3D } from "../types.js";
import { useAutoDispose } from "../utils/ressources.js";

interface PropsNavettes {
  plateau: Plateau;
  navetteOuverte: number;
  qualite?: QualitePlateau3D;
}

interface DonneesNavette {
  numero: number;
  geometrieArc: THREE.TubeGeometry;
  pointsLuminaires: THREE.Vector3[];
}

/**
 * Affiche les 3 navettes en arcs au-dessus du centre du plateau.
 * La navette ouverte (etat.plateau.navetteOuverte) est éclairée, les autres sont éteintes.
 * Les balises lumineuses sont regroupées en deux InstancedMesh (actives / éteintes).
 */
export function Navettes({ plateau, navetteOuverte, qualite = "haute" }: PropsNavettes) {
  const balisesActivesRef = useRef<THREE.InstancedMesh>(null);
  const balisesEteintesRef = useRef<THREE.InstancedMesh>(null);

  const segmentsArc = qualite === "basse" ? 24 : 40;
  const segmentsTube = qualite === "basse" ? 8 : 10;

  const { navettes, geomBalise, materiaux, jetables } = useMemo(() => {
    const casesParId = new Map<string, CasePlateau>(plateau.cases.map((c) => [c.id, c]));

    // Regrouper les liens de chaque navette dans l’ordre entrée -> interne -> sortie
    const groupes = new Map<number, { entree?: string; debut?: string; milieu?: string; sortie?: string }>();

    for (const lien of plateau.liens) {
      if (lien.navette !== undefined) {
        const g = groupes.get(lien.navette) ?? {};
        g.entree = lien.de;
        g.debut = lien.vers;
        groupes.set(lien.navette, g);
      } else if (lien.navetteRetour !== undefined) {
        const g = groupes.get(lien.navetteRetour) ?? {};
        g.milieu = lien.de;
        g.sortie = lien.vers;
        groupes.set(lien.navetteRetour, g);
      }
    }

    const liste: DonneesNavette[] = [];
    const ressources: Array<{ dispose: () => void }> = [];

    for (const [numero, g] of Array.from(groupes.entries()).sort((a, b) => a[0] - b[0])) {
      if (!g.entree || !g.debut || !g.milieu || !g.sortie) continue;
      const cEntree = casesParId.get(g.entree);
      const cDebut = casesParId.get(g.debut);
      const cMilieu = casesParId.get(g.milieu);
      const cSortie = casesParId.get(g.sortie);
      if (!cEntree || !cDebut || !cMilieu || !cSortie) continue;

      const p0 = versPositionMonde(cEntree.x, cEntree.y, -0.04);
      const p1 = versPositionMonde(cDebut.x, cDebut.y, -0.02);
      const p2 = versPositionMonde(cMilieu.x, cMilieu.y, -0.02);
      const p3 = versPositionMonde(cSortie.x, cSortie.y, -0.04);

      // Le pont s’évase aussi dans le plan horizontal pour laisser la planète lisible.
      const pSommet = p1.clone().lerp(p2, 0.5);
      const directionX = p3.x - p0.x;
      const directionZ = p3.z - p0.z;
      const longueurDirection = Math.hypot(directionX, directionZ) || 1;
      const cote = numero === 2 ? -1 : 1;
      const decalageArc = 2.8 + (numero - 1) * 0.35;
      pSommet.x += (-directionZ / longueurDirection) * decalageArc * cote;
      pSommet.z += (directionX / longueurDirection) * decalageArc * cote;
      pSommet.y = 1.8;

      const courbe = new THREE.CatmullRomCurve3([p0, p1, pSommet, p2, p3], false, "catmullrom", 0.35);
      const geometrieArc = new THREE.TubeGeometry(courbe, segmentsArc, 0.085, segmentsTube, false);
      ressources.push(geometrieArc);

      const pointsLuminaires: THREE.Vector3[] = [];
      const nbBalises = 9;
      for (let i = 1; i < nbBalises; i++) {
        const pt = courbe.getPointAt(i / nbBalises);
        pt.y += 0.13;
        pointsLuminaires.push(pt);
      }

      liste.push({
        numero,
        geometrieArc,
        pointsLuminaires,
      });
    }

    const geomB = new THREE.SphereGeometry(0.075, 8, 8);
    const matActive = new THREE.MeshBasicMaterial({ color: COULEURS_DA.navetteActive });
    const matEteinte = new THREE.MeshBasicMaterial({
      color: COULEURS_DA.trait,
      transparent: true,
      opacity: 0.3,
    });
    const matBaliseActive = new THREE.MeshBasicMaterial({ color: COULEURS_DA.lampe });
    const matBaliseEteinte = new THREE.MeshBasicMaterial({
      color: COULEURS_DA.trait,
      transparent: true,
      opacity: 0.25,
    });

    ressources.push(geomB, matActive, matEteinte, matBaliseActive, matBaliseEteinte);

    return {
      navettes: liste,
      geomBalise: geomB,
      materiaux: { matActive, matEteinte, matBaliseActive, matBaliseEteinte },
      jetables: ressources,
    };
  }, [plateau, segmentsArc, segmentsTube]);

  useAutoDispose(jetables);

  const { pointsActifs, pointsEteints } = useMemo(() => {
    const actifs: THREE.Vector3[] = [];
    const eteints: THREE.Vector3[] = [];
    for (const nav of navettes) {
      if (nav.numero === navetteOuverte) {
        actifs.push(...nav.pointsLuminaires);
      } else {
        eteints.push(...nav.pointsLuminaires);
      }
    }
    return { pointsActifs: actifs, pointsEteints: eteints };
  }, [navettes, navetteOuverte]);

  useEffect(() => {
    const obj = new THREE.Object3D();
    if (balisesActivesRef.current) {
      for (let i = 0; i < pointsActifs.length; i++) {
        obj.position.copy(pointsActifs[i]!);
        obj.updateMatrix();
        balisesActivesRef.current.setMatrixAt(i, obj.matrix);
      }
      balisesActivesRef.current.instanceMatrix.needsUpdate = true;
    }
    if (balisesEteintesRef.current) {
      for (let i = 0; i < pointsEteints.length; i++) {
        obj.position.copy(pointsEteints[i]!);
        obj.updateMatrix();
        balisesEteintesRef.current.setMatrixAt(i, obj.matrix);
      }
      balisesEteintesRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [pointsActifs, pointsEteints]);

  return (
    <group name="navettes">
      {navettes.map((nav) => {
        const estOuverte = nav.numero === navetteOuverte;
        return (
          <group key={nav.numero} name={`navette-${nav.numero}`}>
            <mesh
              geometry={nav.geometrieArc}
              material={estOuverte ? materiaux.matActive : materiaux.matEteinte}
            />
          </group>
        );
      })}
      {pointsActifs.length > 0 && (
        <instancedMesh
          key={`balises-actives-${pointsActifs.length}`}
          ref={balisesActivesRef}
          args={[geomBalise, materiaux.matBaliseActive, pointsActifs.length]}
          frustumCulled={false}
        />
      )}
      {pointsEteints.length > 0 && (
        <instancedMesh
          key={`balises-eteintes-${pointsEteints.length}`}
          ref={balisesEteintesRef}
          args={[geomBalise, materiaux.matBaliseEteinte, pointsEteints.length]}
          frustumCulled={false}
        />
      )}
    </group>
  );
}
