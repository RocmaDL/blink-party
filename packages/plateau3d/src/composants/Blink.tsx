import type { CasePlateau, EtatPublic, IdCase, IdJoueur, JoueurPublic, Plateau } from "@blink/shared";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  COULEURS_DA,
  DUREES_MS,
  ECHELLE_BLINK_BASE,
  ecrirePositionMonde,
  HAUTEUR_BLINK_REPOS,
} from "../constantes-3d.js";
import type { AnimationBlinkVole, EtatAnimationsPlateau, QualitePlateau3D } from "../types.js";
import { obtenirGeometriesBlink } from "../utils/geometries.js";
import { useAutoDispose } from "../utils/ressources.js";

interface PropsBlink {
  etat: EtatPublic;
  plateau: Plateau;
  etatAnimRef: React.MutableRefObject<EtatAnimationsPlateau>;
  blinksVolesActifs: AnimationBlinkVole[];
  qualite?: QualitePlateau3D;
  reducedMotion: boolean;
}

/** Écrit la position 3D d’une case dans `cible` sans allouer de vecteur. */
function ecrirePositionCase(
  cible: THREE.Vector3,
  casesParId: Map<string, CasePlateau>,
  idCase: IdCase | null | undefined,
  y = 0
): THREE.Vector3 {
  if (!idCase) return cible.set(0, y, 0);
  const c = casesParId.get(idCase);
  if (!c) return cible.set(0, y, 0);
  return ecrirePositionMonde(cible, c.x, c.y, y);
}

/** Écrit la position 3D courante d’un joueur dans `cible` via un index précalculé. */
function ecrirePositionJoueur(
  cible: THREE.Vector3,
  joueursParId: Map<string, JoueurPublic>,
  casesParId: Map<string, CasePlateau>,
  anim: EtatAnimationsPlateau,
  joueurId: IdJoueur
): THREE.Vector3 {
  const idCase = anim.positionsOverride[joueurId] ?? joueursParId.get(joueurId)?.position;
  return ecrirePositionCase(cible, casesParId, idCase, 1.1);
}

/** Calcule le facteur d’ouverture de l’œil (1 = ouvert, 0.08 = fermé) pendant un clin d’œil de 470 ms. */
function ouvertureClin(ecouleMs: number): number {
  if (ecouleMs < 0 || ecouleMs > DUREES_MS.clinOeilBlink) return 1;
  if (ecouleMs < DUREES_MS.clinFermeture) {
    const t = ecouleMs / DUREES_MS.clinFermeture;
    return 1 - 0.92 * t;
  }
  if (ecouleMs < DUREES_MS.clinFermeture + DUREES_MS.clinTenue) {
    return 0.08;
  }
  const t =
    (ecouleMs - DUREES_MS.clinFermeture - DUREES_MS.clinTenue) / DUREES_MS.clinOuverture;
  return 0.08 + 0.92 * Math.min(1, t);
}

interface PropsOeilBlink {
  materiauJaune: THREE.Material;
  materiauNuit: THREE.Material;
  materiauLampe: THREE.Material;
  geomOeil: { corps: THREE.BufferGeometry; contour: THREE.BufferGeometry };
  geomPupille: THREE.BufferGeometry;
  geomReflet: THREE.BufferGeometry;
  geomCils: THREE.BufferGeometry;
  groupeRef: React.RefObject<THREE.Group | null>;
  ecrasementRef: React.RefObject<THREE.Group | null>;
  pupilleRef: React.RefObject<THREE.Group | null>;
}

/** Maillage 3D réutilisable de l’œil du Blink (#FFD23F, contour #0E1652, 3 cils fusionnés, pupille et reflet). */
function OeilBlink({
  materiauJaune,
  materiauNuit,
  materiauLampe,
  geomOeil,
  geomPupille,
  geomReflet,
  geomCils,
  groupeRef,
  ecrasementRef,
  pupilleRef,
}: PropsOeilBlink) {
  return (
    <group ref={groupeRef} rotation={[-0.36, 0, 0]} scale={ECHELLE_BLINK_BASE}>
      <group ref={ecrasementRef}>
        <mesh geometry={geomOeil.contour} material={materiauNuit} />
        <mesh geometry={geomOeil.corps} material={materiauJaune} />
        <mesh geometry={geomCils} material={materiauNuit} />

        {/* Pupille et reflet lampe */}
        <group ref={pupilleRef} position={[0, 0, 0.085]}>
          <mesh geometry={geomPupille} material={materiauNuit} />
          <mesh geometry={geomReflet} material={materiauLampe} position={[0.06, 0.06, 0.025]} />
        </group>
      </group>
    </group>
  );
}

/** Composant dédié à un Blink temporaire volé entre deux joueurs (« blink_vole »). */
function BlinkVole({
  vol,
  joueursParId,
  casesParId,
  etatAnimRef,
  materiaux,
  geometries,
}: {
  vol: AnimationBlinkVole;
  joueursParId: Map<string, JoueurPublic>;
  casesParId: Map<string, CasePlateau>;
  etatAnimRef: React.MutableRefObject<EtatAnimationsPlateau>;
  materiaux: { jaune: THREE.Material; nuit: THREE.Material; lampe: THREE.Material };
  geometries: {
    oeil: { corps: THREE.BufferGeometry; contour: THREE.BufferGeometry };
    pupille: THREE.BufferGeometry;
    reflet: THREE.BufferGeometry;
    cils: THREE.BufferGeometry;
  };
}) {
  const groupeRef = useRef<THREE.Group>(null);
  const ecrasementRef = useRef<THREE.Group>(null);
  const pupilleRef = useRef<THREE.Group>(null);

  const tmpVictimeRef = useRef(new THREE.Vector3());
  const tmpVoleurRef = useRef(new THREE.Vector3());

  useFrame(() => {
    const g = groupeRef.current;
    if (!g) return;
    const anim = etatAnimRef.current;
    const ecoule = anim.horlogeMs - vol.debutMs;
    const t = Math.max(0, Math.min(1, ecoule / vol.dureeMs));

    const pVictime = ecrirePositionJoueur(tmpVictimeRef.current, joueursParId, casesParId, anim, vol.victimeId);
    const pVoleur = ecrirePositionJoueur(tmpVoleurRef.current, joueursParId, casesParId, anim, vol.voleurId);

    // Trajectoire en arc entre la victime et le voleur (sans allocation)
    pVictime.lerp(pVoleur, t);
    pVictime.y += 0.45 + Math.sin(t * Math.PI) * 1.65;
    g.position.copy(pVictime);
    g.scale.setScalar(ECHELLE_BLINK_BASE * 0.85 * Math.sin(Math.min(1, t * 4) * (Math.PI / 2)));

    if (ecrasementRef.current && pupilleRef.current) {
      const ouv = t > 0.72 ? ouvertureClin((t - 0.72) * vol.dureeMs) : 1;
      ecrasementRef.current.scale.set(1, ouv, 1);
      pupilleRef.current.visible = ouv > 0.2;
    }
  });

  return (
    <OeilBlink
      materiauJaune={materiaux.jaune}
      materiauNuit={materiaux.nuit}
      materiauLampe={materiaux.lampe}
      geomOeil={geometries.oeil}
      geomPupille={geometries.pupille}
      geomReflet={geometries.reflet}
      geomCils={geometries.cils}
      groupeRef={groupeRef}
      ecrasementRef={ecrasementRef}
      pupilleRef={pupilleRef}
    />
  );
}

/**
 * Le Blink jaune (#FFD23F) qui flotte au-dessus de `etat.plateau.caseBlink`,
 * cligne périodiquement et joue les animations d’achat, de déplacement et de vol.
 */
export function Blink({
  etat,
  plateau,
  etatAnimRef,
  blinksVolesActifs,
  qualite = "haute",
  reducedMotion,
}: PropsBlink) {
  const groupeRef = useRef<THREE.Group>(null);
  const ecrasementRef = useRef<THREE.Group>(null);
  const pupilleRef = useRef<THREE.Group>(null);
  const prochainClinRef = useRef<number>(2.5);

  const tmpDepartRef = useRef(new THREE.Vector3());
  const tmpArriveeRef = useRef(new THREE.Vector3());
  const tmpReposRef = useRef(new THREE.Vector3());

  const casesParId = useMemo(
    () => new Map<string, CasePlateau>(plateau.cases.map((c) => [c.id, c])),
    [plateau.cases]
  );

  const joueursParId = useMemo(
    () => new Map<string, JoueurPublic>(etat.joueurs.map((j) => [j.id, j])),
    [etat.joueurs]
  );

  const partages = useMemo(() => {
    const oeil = obtenirGeometriesBlink();
    const pupille = new THREE.SphereGeometry(0.16, 16, 12);
    pupille.scale(1, 1, 0.35);
    const reflet = new THREE.SphereGeometry(0.05, 8, 8);

    // Fusionne les 3 cils en 1 seule géométrie pour limiter les draw calls
    const cilBase = new THREE.CapsuleGeometry(0.025, 0.12, 4, 6);
    const cilG = cilBase.clone();
    cilG.rotateZ(0.38);
    cilG.translate(-0.25, 0.34, 0);
    const cilC = cilBase.clone();
    cilC.translate(0, 0.41, 0);
    const cilD = cilBase.clone();
    cilD.rotateZ(-0.38);
    cilD.translate(0.25, 0.34, 0);
    const cils = mergeGeometries([cilG, cilC, cilD], false) ?? cilBase;
    cilBase.dispose();
    cilG.dispose();
    cilC.dispose();
    cilD.dispose();

    const jaune = new THREE.MeshBasicMaterial({ color: COULEURS_DA.blink });
    const nuit = new THREE.MeshBasicMaterial({ color: COULEURS_DA.nuit });
    const lampe = new THREE.MeshBasicMaterial({ color: COULEURS_DA.lampe });

    return {
      geometries: { oeil, pupille, reflet, cils },
      materiaux: { jaune, nuit, lampe },
      jetables: [pupille, reflet, cils, jaune, nuit, lampe],
    };
  }, []);

  useAutoDispose(partages.jetables);

  useFrame(({ clock }) => {
    const g = groupeRef.current;
    const ecrasement = ecrasementRef.current;
    const pupille = pupilleRef.current;
    if (!g || !ecrasement || !pupille) return;

    const anim = etatAnimRef.current;
    const active = anim.blinkPrincipal;

    if (active && !reducedMotion) {
      const ecoule = anim.horlogeMs - active.debutMs;

      if (active.mode === "achete" && active.versJoueurId) {
        const pDepart = ecrirePositionCase(tmpDepartRef.current, casesParId, active.deCase, HAUTEUR_BLINK_REPOS);
        const pArrivee = ecrirePositionJoueur(
          tmpArriveeRef.current,
          joueursParId,
          casesParId,
          anim,
          active.versJoueurId
        );
        pArrivee.y += 0.45;

        if (ecoule < 300) {
          g.position.copy(pDepart);
          g.scale.setScalar(ECHELLE_BLINK_BASE * (1 + (ecoule / 300) * 0.25));
          ecrasement.scale.set(1, 1, 1);
          pupille.visible = true;
        } else if (ecoule < 1200) {
          const t = (ecoule - 300) / 900;
          pDepart.lerp(pArrivee, t);
          pDepart.y += Math.sin(t * Math.PI) * 1.9;
          g.position.copy(pDepart);
          g.scale.setScalar(ECHELLE_BLINK_BASE * (1.25 - 0.15 * t));
          ecrasement.scale.set(1, 1, 1);
          pupille.visible = true;
        } else if (ecoule < 1670) {
          g.position.copy(pArrivee);
          g.scale.setScalar(ECHELLE_BLINK_BASE * 1.1);
          const ouv = ouvertureClin(ecoule - 1200);
          ecrasement.scale.set(1, ouv, 1);
          pupille.visible = ouv > 0.2;
        } else {
          const t = Math.min(1, (ecoule - 1670) / 730);
          g.position.copy(pArrivee);
          g.position.y += t * 0.35;
          g.scale.setScalar(ECHELLE_BLINK_BASE * Math.max(0.01, 1.1 * (1 - t)));
          ecrasement.scale.set(1, 1, 1);
          pupille.visible = true;
        }
        return;
      }

      if (active.mode === "deplace" && active.versCase) {
        const pDe = ecrirePositionCase(tmpDepartRef.current, casesParId, active.deCase, HAUTEUR_BLINK_REPOS);
        const pVers = ecrirePositionCase(tmpArriveeRef.current, casesParId, active.versCase, HAUTEUR_BLINK_REPOS);

        if (ecoule < 470) {
          g.position.copy(pDe);
          const ouv = Math.max(0.08, 1 - ecoule / 380);
          ecrasement.scale.set(1, ouv, 1);
          g.scale.setScalar(ECHELLE_BLINK_BASE * (1 - (ecoule / 470) * 0.35));
          pupille.visible = ouv > 0.2;
        } else if (ecoule < 1070) {
          const t = (ecoule - 470) / 600;
          pDe.lerp(pVers, t);
          pDe.y += Math.sin(t * Math.PI) * 1.5;
          g.position.copy(pDe);
          g.scale.setScalar(ECHELLE_BLINK_BASE * 0.65);
          ecrasement.scale.set(1, 0.14, 1);
          pupille.visible = false;
        } else {
          const t = Math.min(1, (ecoule - 1070) / 530);
          g.position.copy(pVers);
          g.scale.setScalar(ECHELLE_BLINK_BASE * (0.65 + 0.35 * t));
          const ouv = 0.08 + 0.92 * t;
          ecrasement.scale.set(1, ouv, 1);
          pupille.visible = ouv > 0.2;
        }
        return;
      }
    }

    // Position au repos au-dessus de la case Blink
    const idCaseBlink = anim.caseBlinkOverride ?? etat.plateau.caseBlink;
    const pRepos = ecrirePositionCase(tmpReposRef.current, casesParId, idCaseBlink, HAUTEUR_BLINK_REPOS);
    const t = clock.elapsedTime;
    const animAmbiante = qualite === "haute" && !reducedMotion;

    if (animAmbiante) {
      pRepos.y += Math.sin(t * 2.1) * 0.08;
    }
    g.position.copy(pRepos);
    g.scale.setScalar(ECHELLE_BLINK_BASE);

    // Clin d’œil naturel périodique (coupé sous prefers-reduced-motion et en basse qualité)
    if (!animAmbiante) {
      ecrasement.scale.set(1, 1, 1);
      pupille.visible = true;
      return;
    }

    const ecouleDepuisClin = (t - prochainClinRef.current) * 1000;
    if (ecouleDepuisClin >= 0 && ecouleDepuisClin <= DUREES_MS.clinOeilBlink) {
      const ouv = ouvertureClin(ecouleDepuisClin);
      ecrasement.scale.set(1, ouv, 1);
      pupille.visible = ouv > 0.2;
    } else {
      if (ecouleDepuisClin > DUREES_MS.clinOeilBlink) {
        prochainClinRef.current = t + 4.5 + ((t * 17) % 3);
      }
      ecrasement.scale.set(1, 1, 1);
      pupille.visible = true;
    }
  });

  return (
    <group name="blink">
      <OeilBlink
        materiauJaune={partages.materiaux.jaune}
        materiauNuit={partages.materiaux.nuit}
        materiauLampe={partages.materiaux.lampe}
        geomOeil={partages.geometries.oeil}
        geomPupille={partages.geometries.pupille}
        geomReflet={partages.geometries.reflet}
        geomCils={partages.geometries.cils}
        groupeRef={groupeRef}
        ecrasementRef={ecrasementRef}
        pupilleRef={pupilleRef}
      />

      {blinksVolesActifs.map((vol) => (
        <BlinkVole
          key={vol.id}
          vol={vol}
          joueursParId={joueursParId}
          casesParId={casesParId}
          etatAnimRef={etatAnimRef}
          materiaux={partages.materiaux}
          geometries={partages.geometries}
        />
      ))}
    </group>
  );
}
