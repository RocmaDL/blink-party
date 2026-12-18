import { COULEURS, type Astre, type CasePlateau, type JoueurPublic } from "@blink/shared";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  COULEURS_DA,
  decalageRosace,
  DUREES_MS,
  ECHELLE_PION_BASE,
  ecrireDecalageRosace,
  ecrirePositionMonde,
  HAUTEUR_PION_BASE,
} from "../constantes-3d.js";
import type { EtatAnimationsPlateau, PopupPiecesPion, QualitePlateau3D } from "../types.js";
import { obtenirGeometriesPion, type GeometriesPion } from "../utils/geometries.js";
import { enregistrerNettoyageCache } from "../utils/ressources.js";
import { Etiquette } from "./Etiquette.js";

interface PropsPion {
  joueur: JoueurPublic;
  estCapitaine: boolean;
  indexSurCase: number;
  totalSurCase: number;
  casesParId: Map<string, CasePlateau>;
  etatAnimRef: React.MutableRefObject<EtatAnimationsPlateau>;
  popupPieces?: PopupPiecesPion;
  qualite?: QualitePlateau3D;
  reducedMotion: boolean;
}

interface GeometriesFusionneesAstre {
  yeuxContourEtPupilles: THREE.BufferGeometry;
  yeuxScleres: THREE.BufferGeometry;
  yeuxPaupieres: THREE.BufferGeometry;
  satContour?: THREE.BufferGeometry;
  satCorps?: THREE.BufferGeometry;
  caillouCrateres?: THREE.BufferGeometry;
  cometeTraits?: THREE.BufferGeometry;
}

interface MateriauxPion {
  corps: THREE.MeshBasicMaterial;
  contour: THREE.MeshBasicMaterial;
  /** Contour « coque inversée » : seules les faces arrière sont dessinées, derrière le corps (sphères, anneau). */
  contourCoque: THREE.MeshBasicMaterial;
  sclere: THREE.MeshBasicMaterial;
  cratere: THREE.MeshBasicMaterial;
}

const cacheMateriauxPion = new Map<string, MateriauxPion>();
const cacheGeosAstreFusionnees = new Map<Astre, GeometriesFusionneesAstre>();
const HAUTEUR_ANCRE_ETIQUETTE = 3.7;

enregistrerNettoyageCache(() => {
  for (const mats of cacheMateriauxPion.values()) {
    mats.corps.dispose();
    mats.contour.dispose();
    mats.contourCoque.dispose();
    mats.sclere.dispose();
    mats.cratere.dispose();
  }
  cacheMateriauxPion.clear();

  for (const geos of cacheGeosAstreFusionnees.values()) {
    geos.yeuxContourEtPupilles.dispose();
    geos.yeuxScleres.dispose();
    geos.yeuxPaupieres.dispose();
    geos.satContour?.dispose();
    geos.satCorps?.dispose();
    geos.caillouCrateres?.dispose();
    geos.cometeTraits?.dispose();
  }
  cacheGeosAstreFusionnees.clear();
});

function obtenirMateriauxPion(couleurJoueur: string, connecte: boolean): MateriauxPion {
  const cle = `${couleurJoueur}:${connecte ? "1" : "0"}`;
  const existant = cacheMateriauxPion.get(cle);
  if (existant) return existant;

  const opacite = connecte ? 1 : 0.4;
  const transparent = !connecte;
  const mats: MateriauxPion = {
    corps: new THREE.MeshBasicMaterial({ color: couleurJoueur, transparent, opacity: opacite }),
    contour: new THREE.MeshBasicMaterial({ color: COULEURS_DA.nuit, transparent, opacity: opacite }),
    contourCoque: new THREE.MeshBasicMaterial({
      color: COULEURS_DA.nuit,
      side: THREE.BackSide,
      transparent,
      opacity: opacite,
    }),
    sclere: new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent, opacity: opacite }),
    cratere: new THREE.MeshBasicMaterial({
      color: COULEURS_DA.nuit,
      transparent: true,
      opacity: opacite * 0.24,
    }),
  };
  cacheMateriauxPion.set(cle, mats);
  return mats;
}

function fusionnerListe(parties: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const norm = parties.map((g) => (g.index ? g.toNonIndexed() : g));
  const res = mergeGeometries(norm, false) ?? norm[0]!;
  for (const g of parties) g.dispose();
  for (const g of norm) {
    if (g !== res) g.dispose();
  }
  return res;
}

function obtenirGeometriesFusionneesAstre(astre: Astre, geomPion: GeometriesPion): GeometriesFusionneesAstre {
  const existante = cacheGeosAstreFusionnees.get(astre);
  if (existante) return existante;

  const [oeilG, oeilD] = geomPion.yeux;
  const yeuxPositions = [oeilG, oeilD] as const;

  const contourEtPupilles: THREE.BufferGeometry[] = [];
  const scleres: THREE.BufferGeometry[] = [];
  const paupieres: THREE.BufferGeometry[] = [];

  for (const [ox, oy, oz] of yeuxPositions) {
    const sc = new THREE.SphereGeometry(0.088, 12, 10);
    sc.scale(0.85, 1.05, 0.32);
    sc.translate(ox, oy, oz - 0.005);
    contourEtPupilles.push(sc);

    const pup = new THREE.SphereGeometry(0.036, 10, 8);
    pup.scale(1, 1, 0.4);
    pup.translate(ox + 0.012, oy - 0.012, oz + 0.022);
    contourEtPupilles.push(pup);

    const sl = new THREE.SphereGeometry(0.068, 12, 10);
    sl.scale(0.85, 1.05, 0.35);
    sl.translate(ox, oy, oz);
    scleres.push(sl);

    const pau = new THREE.SphereGeometry(0.072, 12, 10);
    pau.scale(0.92, 1.1, 0.38);
    pau.translate(ox, oy, oz + 0.015);
    paupieres.push(pau);
  }

  const resultat: GeometriesFusionneesAstre = {
    yeuxContourEtPupilles: fusionnerListe(contourEtPupilles),
    yeuxScleres: fusionnerListe(scleres),
    yeuxPaupieres: fusionnerListe(paupieres),
  };

  if (astre === "satellite") {
    const tige = new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8);
    tige.translate(0, 0.31, 0);
    const bouleC = new THREE.SphereGeometry(0.08, 10, 8);
    bouleC.translate(0, 0.4, 0);
    const panGC = new THREE.BoxGeometry(0.21, 0.39, 0.07);
    panGC.translate(-0.39, 0, -0.01);
    const panDC = new THREE.BoxGeometry(0.21, 0.39, 0.07);
    panDC.translate(0.39, 0, -0.01);
    resultat.satContour = fusionnerListe([tige, bouleC, panGC, panDC]);

    const boule = new THREE.SphereGeometry(0.055, 10, 8);
    boule.translate(0, 0.4, 0);
    const panG = new THREE.BoxGeometry(0.16, 0.34, 0.08);
    panG.translate(-0.39, 0, 0);
    const panD = new THREE.BoxGeometry(0.16, 0.34, 0.08);
    panD.translate(0.39, 0, 0);
    resultat.satCorps = fusionnerListe([boule, panG, panD]);
  } else if (astre === "caillou") {
    const c1 = new THREE.CircleGeometry(0.055 * 1.15, 10);
    c1.translate(0.18, -0.18, 0.115);
    const c2 = new THREE.CircleGeometry(0.055 * 0.78, 10);
    c2.translate(-0.19, -0.16, 0.115);
    const c3 = new THREE.CircleGeometry(0.055 * 0.7, 10);
    c3.translate(0.16, 0.2, 0.115);
    resultat.caillouCrateres = fusionnerListe([c1, c2, c3]);
  } else if (astre === "comete") {
    const t1 = new THREE.CapsuleGeometry(0.02, 0.14, 4, 6);
    t1.translate(-0.07, 0.05, 0);
    t1.rotateZ(0.78);
    t1.translate(-0.22, 0.2, 0.095);
    const t2 = new THREE.CapsuleGeometry(0.02, 0.14, 4, 6);
    t2.translate(0.08, -0.04, 0);
    t2.rotateZ(0.78);
    t2.translate(-0.22, 0.2, 0.095);
    resultat.cometeTraits = fusionnerListe([t1, t2]);
  }

  cacheGeosAstreFusionnees.set(astre, resultat);
  return resultat;
}

/** Détails visuels propres à certains astres pour garantir la lisibilité daltonienne en niveaux de gris. */
function DetailsAstre({
  astre,
  geomPion,
  geosFusionnees,
  matCorps,
  matContour,
  matCoque,
  matCratere,
}: {
  astre: Astre;
  geomPion: GeometriesPion;
  geosFusionnees: GeometriesFusionneesAstre;
  matCorps: THREE.Material;
  matContour: THREE.Material;
  matCoque: THREE.Material;
  matCratere: THREE.Material;
}) {
  if (astre === "anneau" && geomPion.anneau && geomPion.anneauContour) {
    return (
      <group rotation={[Math.PI / 2 - 0.28, 0, -0.28]}>
        <mesh geometry={geomPion.anneauContour} material={matCoque} />
        <mesh geometry={geomPion.anneau} material={matCorps} />
      </group>
    );
  }

  if (astre === "satellite" && geosFusionnees.satContour && geosFusionnees.satCorps) {
    return (
      <group>
        <mesh geometry={geosFusionnees.satContour} material={matContour} />
        <mesh geometry={geosFusionnees.satCorps} material={matCorps} />
      </group>
    );
  }

  if (astre === "caillou" && geosFusionnees.caillouCrateres) {
    return <mesh geometry={geosFusionnees.caillouCrateres} material={matCratere} />;
  }

  if (astre === "comete" && geosFusionnees.cometeTraits) {
    return <mesh geometry={geosFusionnees.cometeTraits} material={matContour} />;
  }

  return null;
}

/**
 * Pion 3D d’un joueur : silhouette d’astre unique, deux yeux clignants fusionnés,
 * placement en rosace sur les cases partagées, interpolation vers la rosace de destination
 * lors des déplacements simultanés et atténuation « en orbite » si déconnecté.
 */
export function Pion({
  joueur,
  estCapitaine,
  indexSurCase,
  totalSurCase,
  casesParId,
  etatAnimRef,
  popupPieces,
  qualite = "haute",
  reducedMotion,
}: PropsPion) {
  const groupeRef = useRef<THREE.Group>(null);
  const corpsRef = useRef<THREE.Group>(null);
  const paupieresRef = useRef<THREE.Mesh>(null);
  const positionCouranteRef = useRef<THREE.Vector3 | null>(null);
  const echelleCouranteRef = useRef<number>(ECHELLE_PION_BASE);

  // Vecteurs temporaires réutilisés dans useFrame (zéro allocation par image)
  const tmpDeRef = useRef(new THREE.Vector3());
  const tmpVersRef = useRef(new THREE.Vector3());
  const tmpCibleRef = useRef(new THREE.Vector3());
  const tmpRosaceDepRef = useRef({ dx: 0, dz: 0, echelle: 1 });
  const tmpRosaceArrRef = useRef({ dx: 0, dz: 0, echelle: 1 });

  // Délai propre à chaque pion pour un clignement naturel désynchronisé (4 à 9 s)
  const etatClignementRef = useRef<{ prochain: number }>({
    prochain: 2 + ((joueur.tourArrivee * 1.7 + indexSurCase * 1.3) % 5),
  });

  const couleurJoueur = COULEURS[joueur.couleur];
  const geomPion = useMemo(() => obtenirGeometriesPion(joueur.astre), [joueur.astre]);
  const geosFusionnees = useMemo(
    () => obtenirGeometriesFusionneesAstre(joueur.astre, geomPion),
    [joueur.astre, geomPion]
  );
  const materiaux = useMemo(
    () => obtenirMateriauxPion(couleurJoueur, joueur.connecte),
    [couleurJoueur, joueur.connecte]
  );

  const rosaceRepos = useMemo(
    () => decalageRosace(indexSurCase, totalSurCase),
    [indexSurCase, totalSurCase]
  );

  const echelleGroupe = rosaceRepos.echelle * ECHELLE_PION_BASE;
  // Chaque pseudo reste au-dessus de son propre pion : les pions étant plus écartés, les pastilles ne se chevauchent plus.
  const etiquettesEmpilees = false as boolean;
  // La pile de pseudos grandit vers le haut pour ne pas cacher les pions.
  const decalageVerticalEtiquette = etiquettesEmpilees ? (indexSurCase - (totalSurCase - 1)) * 64 : 0;
  // À trois sur une case, le pseudo du pion central est surélevé pour ne pas chevaucher ses voisins.
  const surelevationCentre = totalSurCase === 3 && indexSurCase === 1 ? -58 : 0;
  const decalageVerticalMaxEtiquette = etiquettesEmpilees ? (totalSurCase - 1) * 64 : 0;
  // L’ancre est enfant du groupe mis à l’échelle : compenser son échelle pour viser le centre de la case.
  const correctionXEtiquette = etiquettesEmpilees ? (1.5 - rosaceRepos.dx) / echelleGroupe : 0;
  const correctionZEtiquette = etiquettesEmpilees ? -rosaceRepos.dz / echelleGroupe : 0;
  const positionYEtiquette = (HAUTEUR_ANCRE_ETIQUETTE - HAUTEUR_PION_BASE) / echelleGroupe;
  const masquerPseudo = totalSurCase >= 4;

  useFrame(({ clock }, delta) => {
    const g = groupeRef.current;
    const corps = corpsRef.current;
    if (!g || !corps) return;

    const anim = etatAnimRef.current;
    const dep = anim.deplacements[joueur.id];

    let cibleX = 0;
    let cibleY = HAUTEUR_PION_BASE;
    let cibleZ = 0;
    let cibleEchelle = rosaceRepos.echelle * ECHELLE_PION_BASE;
    let ecrasementY = 1;
    let ecrasementXZ = 1;

    if (dep && dep.chemin.length > 0 && !reducedMotion) {
      const ecoule = Math.max(0, anim.horlogeMs - dep.debutMs);
      const nbPas = Math.max(1, dep.chemin.length - 1);
      const indexPas = Math.min(nbPas - 1, Math.floor(ecoule / dep.dureePasMs));
      const tPas = Math.min(1, (ecoule - indexPas * dep.dureePasMs) / dep.dureePasMs);
      const tGlobal = Math.min(1, ecoule / (nbPas * dep.dureePasMs));

      const idDe = dep.chemin[indexPas]!;
      const idVers = dep.chemin[Math.min(dep.chemin.length - 1, indexPas + 1)]!;
      const cDe = casesParId.get(idDe);
      const cVers = casesParId.get(idVers);

      if (cDe && cVers) {
        const pDe = ecrirePositionMonde(tmpDeRef.current, cDe.x, cDe.y, HAUTEUR_PION_BASE);
        const pVers = ecrirePositionMonde(tmpVersRef.current, cVers.x, cVers.y, HAUTEUR_PION_BASE);

        const rDep = ecrireDecalageRosace(tmpRosaceDepRef.current, dep.indexDepart, dep.totalDepart);
        const rArr = ecrireDecalageRosace(tmpRosaceArrRef.current, dep.indexArrivee, dep.totalArrivee);

        // Interpolation progressive du décalage en rosace vers les emplacements de destination
        const dx = rDep.dx + (rArr.dx - rDep.dx) * tGlobal;
        const dz = rDep.dz + (rArr.dz - rDep.dz) * tGlobal;

        cibleX = pDe.x + (pVers.x - pDe.x) * tPas + dx;
        cibleZ = pDe.z + (pVers.z - pDe.z) * tPas + dz;
        cibleY = HAUTEUR_PION_BASE + Math.sin(tPas * Math.PI) * 0.52;
        cibleEchelle = (rDep.echelle + (rArr.echelle - rDep.echelle) * tGlobal) * ECHELLE_PION_BASE;

        if (tPas > 0.85) {
          const pAtter = (tPas - 0.85) / 0.15;
          ecrasementY = 1 - Math.sin(pAtter * Math.PI) * 0.14;
          ecrasementXZ = 1 + Math.sin(pAtter * Math.PI) * 0.08;
        }
      }

      if (!positionCouranteRef.current) {
        positionCouranteRef.current = new THREE.Vector3(cibleX, cibleY, cibleZ);
      } else {
        positionCouranteRef.current.set(cibleX, cibleY, cibleZ);
      }
    } else {
      const idCase = anim.positionsOverride[joueur.id] ?? joueur.position;
      const c = idCase ? casesParId.get(idCase) : undefined;
      if (c) {
        const p = ecrirePositionMonde(tmpCibleRef.current, c.x, c.y, HAUTEUR_PION_BASE);
        cibleX = p.x + rosaceRepos.dx;
        cibleZ = p.z + rosaceRepos.dz;
      }

      // Légère secousse si perte de pièces active
      const popup = anim.popupsPieces[joueur.id];
      if (popup && popup.delta < 0 && !reducedMotion) {
        const ecoulePopup = anim.horlogeMs - popup.debutMs;
        if (ecoulePopup >= 0 && ecoulePopup < 420) {
          const tPerte = ecoulePopup / 420;
          cibleX += Math.sin(tPerte * Math.PI * 6) * 0.07;
          ecrasementY = 1 - Math.sin(tPerte * Math.PI) * 0.18;
          ecrasementXZ = 1 + Math.sin(tPerte * Math.PI) * 0.12;
        }
      }

      if (!positionCouranteRef.current) {
        positionCouranteRef.current = new THREE.Vector3(cibleX, cibleY, cibleZ);
      } else if (reducedMotion) {
        positionCouranteRef.current.set(cibleX, cibleY, cibleZ);
      } else {
        const facteur = Math.min(1, delta * 9);
        tmpCibleRef.current.set(cibleX, cibleY, cibleZ);
        positionCouranteRef.current.lerp(tmpCibleRef.current, facteur);
      }
    }

    echelleCouranteRef.current = reducedMotion
      ? cibleEchelle
      : THREE.MathUtils.lerp(echelleCouranteRef.current, cibleEchelle, Math.min(1, delta * 9));

    g.position.copy(positionCouranteRef.current);
    g.scale.setScalar(echelleCouranteRef.current);
    corps.scale.set(ecrasementXZ, ecrasementY, ecrasementXZ);

    // Clignement des yeux : fermés si déconnecté (« en orbite »), sinon clin de 150 ms toutes les 4 à 9 s
    const paupieres = paupieresRef.current;
    if (!paupieres) return;

    if (!joueur.connecte) {
      paupieres.visible = true;
      return;
    }

    if (reducedMotion || qualite === "basse") {
      paupieres.visible = false;
      return;
    }

    const t = clock.elapsedTime;
    const ecouleClinMs = (t - etatClignementRef.current.prochain) * 1000;
    const ferme = ecouleClinMs >= 0 && ecouleClinMs <= DUREES_MS.clignementPion;
    paupieres.visible = ferme;

    if (ecouleClinMs > DUREES_MS.clignementPion) {
      etatClignementRef.current.prochain = t + 4 + ((t * 13 + indexSurCase) % 5);
    }
  });

  if (!joueur.position) {
    return null;
  }

  return (
    <group ref={groupeRef} name={`pion-${joueur.id}`}>
      {/* Silhouette inclinée vers la caméra fixe pour rester lisible à 3 m */}
      <group ref={corpsRef} rotation={[-0.36, 0, 0]}>
        <mesh
          geometry={geomPion.contour}
          material={joueur.astre === "anneau" ? materiaux.contourCoque : materiaux.contour}
        />
        <mesh geometry={geomPion.corps} material={materiaux.corps} />

        <DetailsAstre
          astre={joueur.astre}
          geomPion={geomPion}
          geosFusionnees={geosFusionnees}
          matCorps={materiaux.corps}
          matContour={materiaux.contour}
          matCoque={materiaux.contourCoque}
          matCratere={materiaux.cratere}
        />

        {/* Les deux yeux fusionnés (3 draw calls au lieu de 8) */}
        <mesh geometry={geosFusionnees.yeuxContourEtPupilles} material={materiaux.contour} />
        <mesh geometry={geosFusionnees.yeuxScleres} material={materiaux.sclere} />
        <mesh
          ref={paupieresRef}
          geometry={geosFusionnees.yeuxPaupieres}
          material={materiaux.corps}
          visible={!joueur.connecte}
        />
      </group>

      {/* Étiquette pseudo (masquée à 4–8 pions) + popups de pièces */}
      <Etiquette
        joueur={joueur}
        estCapitaine={estCapitaine}
        decalageVerticalPx={decalageVerticalEtiquette + surelevationCentre}
        decalageVerticalMaxPx={decalageVerticalMaxEtiquette}
        decalageX={correctionXEtiquette}
        decalageY={positionYEtiquette}
        decalageZ={correctionZEtiquette}
        masquerPseudo={masquerPseudo}
        popupPieces={popupPieces}
        reducedMotion={reducedMotion}
      />
    </group>
  );
}
