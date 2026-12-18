import type { Astre, TypeCase } from "@blink/shared";
import * as THREE from "three";
import { HAUTEUR_CASE, RAYON_CASE, RAYON_CASE_BLINK } from "../constantes-3d.js";
import { enregistrerNettoyageCache } from "./ressources.js";

/** Convertit une coordonnée SVG (0..120, Y vers le bas) vers l’espace pion (-0.48..+0.48, Y vers le haut). */
function svgVersPion(sx: number, sy: number, echelle = 0.96): [number, number] {
  return [((sx - 60) / 120) * echelle, ((60 - sy) / 120) * echelle];
}

/** Crée un rectangle arrondi centré en (0, 0). */
function creerShapeCarreArrondi(largeur: number, hauteur: number, rayon: number): THREE.Shape {
  const w = largeur / 2;
  const h = hauteur / 2;
  const r = Math.min(rayon, w, h);
  const s = new THREE.Shape();
  s.moveTo(-w + r, -h);
  s.lineTo(w - r, -h);
  s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h);
  s.quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r);
  s.quadraticCurveTo(-w, -h, -w + r, -h);
  return s;
}

/** Crée une forme festonnée à 12 lobes pour la case Chaos. */
function creerShapeChaos(rayon: number): THREE.Shape {
  const s = new THREE.Shape();
  const lobes = 12;
  const rCreux = rayon * 0.84;
  const rCrete = rayon * 1.04;
  for (let i = 0; i < lobes; i++) {
    const a0 = (i / lobes) * Math.PI * 2;
    const aMilieu = ((i + 0.5) / lobes) * Math.PI * 2;
    const a1 = ((i + 1) / lobes) * Math.PI * 2;
    const x0 = Math.cos(a0) * rCreux;
    const y0 = Math.sin(a0) * rCreux;
    const xm = Math.cos(aMilieu) * rCrete;
    const ym = Math.sin(aMilieu) * rCrete;
    const x1 = Math.cos(a1) * rCreux;
    const y1 = Math.sin(a1) * rCreux;
    if (i === 0) s.moveTo(x0, y0);
    s.quadraticCurveTo(xm, ym, x1, y1);
  }
  s.closePath();
  return s;
}

/** Crée une forme en goutte arrondie pour la case Vol de Blink (06-plateau-et-cases.md). */
function creerShapeGoutte(rayon: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, rayon * 1.15);
  s.bezierCurveTo(rayon * 0.65, rayon * 0.45, rayon * 1.05, -rayon * 0.1, rayon * 0.92, -rayon * 0.48);
  s.bezierCurveTo(rayon * 0.78, -rayon * 0.95, -rayon * 0.78, -rayon * 0.95, -rayon * 0.92, -rayon * 0.48);
  s.bezierCurveTo(-rayon * 1.05, -rayon * 0.1, -rayon * 0.65, rayon * 0.45, 0, rayon * 1.15);
  s.closePath();
  return s;
}

export interface GeometriesCase {
  corps: THREE.BufferGeometry;
  contour: THREE.BufferGeometry;
}

const cacheCases = new Map<string, GeometriesCase>();

/** Retourne les géométries partagées (corps + contour nuit) d’un type de case. */
export function obtenirGeometriesCase(typeCase: TypeCase): GeometriesCase {
  const cle = typeCase === "bleue" || typeCase === "rouge" ? "disque" : typeCase;
  const existante = cacheCases.get(cle);
  if (existante) return existante;

  let geom: GeometriesCase;

  if (cle === "disque") {
    geom = {
      corps: new THREE.CylinderGeometry(RAYON_CASE, RAYON_CASE, HAUTEUR_CASE, 32),
      contour: new THREE.CylinderGeometry(RAYON_CASE * 1.11, RAYON_CASE * 1.11, HAUTEUR_CASE * 0.78, 32),
    };
  } else if (cle === "blink") {
    geom = {
      corps: new THREE.CylinderGeometry(RAYON_CASE_BLINK, RAYON_CASE_BLINK, HAUTEUR_CASE * 1.15, 36),
      contour: new THREE.CylinderGeometry(RAYON_CASE_BLINK * 1.11, RAYON_CASE_BLINK * 1.11, HAUTEUR_CASE * 0.9, 36),
    };
  } else if (cle === "boutique") {
    const cote = RAYON_CASE * 1.85;
    const shapeCorps = creerShapeCarreArrondi(cote, cote, cote * 0.22);
    const shapeContour = creerShapeCarreArrondi(cote * 1.12, cote * 1.12, cote * 0.25);
    const corps = new THREE.ExtrudeGeometry(shapeCorps, { depth: HAUTEUR_CASE, bevelEnabled: false });
    const contour = new THREE.ExtrudeGeometry(shapeContour, { depth: HAUTEUR_CASE * 0.78, bevelEnabled: false });
    corps.translate(0, 0, -HAUTEUR_CASE / 2);
    contour.translate(0, 0, -(HAUTEUR_CASE * 0.78) / 2);
    corps.rotateX(-Math.PI / 2);
    contour.rotateX(-Math.PI / 2);
    geom = { corps, contour };
  } else if (cle === "chaos") {
    const shapeCorps = creerShapeChaos(RAYON_CASE * 1.04);
    const shapeContour = creerShapeChaos(RAYON_CASE * 1.16);
    const corps = new THREE.ExtrudeGeometry(shapeCorps, { depth: HAUTEUR_CASE, bevelEnabled: false, curveSegments: 8 });
    const contour = new THREE.ExtrudeGeometry(shapeContour, { depth: HAUTEUR_CASE * 0.78, bevelEnabled: false, curveSegments: 8 });
    corps.translate(0, 0, -HAUTEUR_CASE / 2);
    contour.translate(0, 0, -(HAUTEUR_CASE * 0.78) / 2);
    corps.rotateX(-Math.PI / 2);
    contour.rotateX(-Math.PI / 2);
    geom = { corps, contour };
  } else if (cle === "cadeau") {
    const cote = RAYON_CASE * 1.66;
    const shapeCorps = creerShapeCarreArrondi(cote, cote, cote * 0.18);
    const shapeContour = creerShapeCarreArrondi(cote * 1.13, cote * 1.13, cote * 0.21);
    const corps = new THREE.ExtrudeGeometry(shapeCorps, { depth: HAUTEUR_CASE, bevelEnabled: false });
    const contour = new THREE.ExtrudeGeometry(shapeContour, { depth: HAUTEUR_CASE * 0.78, bevelEnabled: false });
    corps.translate(0, 0, -HAUTEUR_CASE / 2);
    contour.translate(0, 0, -(HAUTEUR_CASE * 0.78) / 2);
    corps.rotateZ(Math.PI / 4);
    contour.rotateZ(Math.PI / 4);
    corps.rotateX(-Math.PI / 2);
    contour.rotateX(-Math.PI / 2);
    geom = { corps, contour };
  } else {
    // vol_blink : forme en goutte
    const shapeCorps = creerShapeGoutte(RAYON_CASE * 1.05);
    const shapeContour = creerShapeGoutte(RAYON_CASE * 1.17);
    const corps = new THREE.ExtrudeGeometry(shapeCorps, { depth: HAUTEUR_CASE, bevelEnabled: false, curveSegments: 16 });
    const contour = new THREE.ExtrudeGeometry(shapeContour, { depth: HAUTEUR_CASE * 0.78, bevelEnabled: false, curveSegments: 16 });
    corps.translate(0, 0, -HAUTEUR_CASE / 2);
    contour.translate(0, 0, -(HAUTEUR_CASE * 0.78) / 2);
    corps.rotateX(-Math.PI / 2);
    contour.rotateX(-Math.PI / 2);
    geom = { corps, contour };
  }

  cacheCases.set(cle, geom);
  return geom;
}

export interface GeometriesPion {
  corps: THREE.BufferGeometry;
  contour: THREE.BufferGeometry;
  /** Coordonnées locales des deux yeux (x, y, z) sur la face avant du pion. */
  yeux: readonly [readonly [number, number, number], readonly [number, number, number]];
  /** Géométrie optionnelle d’anneau ou d’appendice propre à certains astres. */
  anneau?: THREE.BufferGeometry;
  anneauContour?: THREE.BufferGeometry;
}

const cachePions = new Map<Astre, GeometriesPion>();

function creerExtrusionPion(shape: THREE.Shape, profondeur = 0.14): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: profondeur,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 20,
  });
  g.translate(0, 0, -profondeur / 2);
  return g;
}

function creerContourPion(shape: THREE.Shape, profondeur = 0.12, echelle = 1.11): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: profondeur,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 20,
  });
  g.scale(echelle, echelle, 1);
  g.translate(0, 0, -profondeur / 2 - 0.022);
  return g;
}

/** Retourne les géométries partagées pour chacun des 8 astres joueurs. */
export function obtenirGeometriesPion(astre: Astre): GeometriesPion {
  const existante = cachePions.get(astre);
  if (existante) return existante;

  let resultat: GeometriesPion;

  switch (astre) {
    case "anneau": {
      const corps = new THREE.SphereGeometry(0.28, 24, 18);
      const contour = new THREE.SphereGeometry(0.32, 24, 18);
      const anneau = new THREE.TorusGeometry(0.42, 0.045, 10, 32);
      const anneauContour = new THREE.TorusGeometry(0.42, 0.072, 10, 32);
      resultat = {
        corps,
        contour,
        anneau,
        anneauContour,
        yeux: [
          [-0.09, 0.05, 0.26],
          [0.09, 0.05, 0.26],
        ],
      };
      break;
    }

    case "croissant": {
      const shape = new THREE.Shape();
      // Croissant fidèle à pion-croissant.svg
      const [x1, y1] = svgVersPion(84, 14);
      const [x2, y2] = svgVersPion(84, 110);
      shape.moveTo(x1, y1);
      shape.bezierCurveTo(...svgVersPion(22, 12), ...svgVersPion(12, 112), x2, y2);
      shape.bezierCurveTo(...svgVersPion(46, 90), ...svgVersPion(46, 34), x1, y1);
      shape.closePath();

      resultat = {
        corps: creerExtrusionPion(shape),
        contour: creerContourPion(shape),
        yeux: [
          [-0.18, 0.02, 0.095],
          [-0.02, 0.06, 0.095],
        ],
      };
      break;
    }

    case "comete": {
      const shape = new THREE.Shape();
      const [x0, y0] = svgVersPion(14, 14);
      shape.moveTo(x0, y0);
      shape.bezierCurveTo(...svgVersPion(40, 22), ...svgVersPion(100, 36), ...svgVersPion(100, 72));
      shape.bezierCurveTo(...svgVersPion(100, 92), ...svgVersPion(84, 106), ...svgVersPion(66, 106));
      shape.bezierCurveTo(...svgVersPion(46, 106), ...svgVersPion(32, 92), ...svgVersPion(32, 72));
      shape.bezierCurveTo(...svgVersPion(32, 52), ...svgVersPion(24, 32), x0, y0);
      shape.closePath();

      resultat = {
        corps: creerExtrusionPion(shape),
        contour: creerContourPion(shape),
        yeux: [
          [-0.03, -0.09, 0.095],
          [0.14, -0.08, 0.095],
        ],
      };
      break;
    }

    case "caillou": {
      const shape = new THREE.Shape();
      const pts: Array<[number, number]> = [
        [28, 38],
        [44, 18],
        [68, 20],
        [95, 28],
        [104, 54],
        [96, 86],
        [76, 104],
        [48, 102],
        [22, 86],
        [16, 60],
      ];
      const conv = pts.map(([sx, sy]) => svgVersPion(sx, sy));
      const premier = conv[0]!;
      shape.moveTo(premier[0], premier[1]);
      for (let i = 1; i < conv.length; i++) {
        const p = conv[i]!;
        const prev = conv[i - 1]!;
        const mx = (prev[0] + p[0]) / 2;
        const my = (prev[1] + p[1]) / 2;
        shape.quadraticCurveTo(prev[0], prev[1], mx, my);
      }
      shape.closePath();

      resultat = {
        corps: creerExtrusionPion(shape, 0.18),
        contour: creerContourPion(shape, 0.16),
        yeux: [
          [-0.09, 0.03, 0.115],
          [0.09, 0.03, 0.115],
        ],
      };
      break;
    }

    case "soleil": {
      // Étoile à 8 rais réguliers (conforme à la DA : pas d’étoile à 5 branches)
      const shape = new THREE.Shape();
      const pointes = 8;
      const rExt = 0.46;
      const rInt = 0.29;
      for (let i = 0; i < pointes * 2; i++) {
        const a = (i / (pointes * 2)) * Math.PI * 2 + Math.PI / 8;
        const r = i % 2 === 0 ? rExt : rInt;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) shape.moveTo(px, py);
        else shape.lineTo(px, py);
      }
      shape.closePath();

      resultat = {
        corps: creerExtrusionPion(shape),
        contour: creerContourPion(shape),
        yeux: [
          [-0.085, 0.01, 0.095],
          [0.085, 0.01, 0.095],
        ],
      };
      break;
    }

    case "nuage": {
      const shape = new THREE.Shape();
      const [x0, y0] = svgVersPion(26, 92);
      shape.moveTo(x0, y0);
      shape.bezierCurveTo(...svgVersPion(6, 90), ...svgVersPion(8, 54), ...svgVersPion(28, 54));
      shape.bezierCurveTo(...svgVersPion(30, 26), ...svgVersPion(68, 22), ...svgVersPion(78, 46));
      shape.bezierCurveTo(...svgVersPion(108, 44), ...svgVersPion(114, 90), ...svgVersPion(92, 92));
      shape.lineTo(x0, y0);
      shape.closePath();

      resultat = {
        corps: creerExtrusionPion(shape),
        contour: creerContourPion(shape),
        yeux: [
          [-0.08, -0.06, 0.095],
          [0.09, -0.06, 0.095],
        ],
      };
      break;
    }

    case "satellite": {
      // Corps carré arrondi + 2 panneaux latéraux via un seul profil combiné ou corps + panneaux
      const shape = creerShapeCarreArrondi(0.5, 0.5, 0.11);
      resultat = {
        corps: creerExtrusionPion(shape, 0.16),
        contour: creerContourPion(shape, 0.14),
        yeux: [
          [-0.08, 0.0, 0.105],
          [0.08, 0.0, 0.105],
        ],
      };
      break;
    }

    case "fusee": {
      const shape = new THREE.Shape();
      // Ogive + ailerons intégrés dans une silhouette fluide
      shape.moveTo(...svgVersPion(60, 8));
      shape.bezierCurveTo(...svgVersPion(86, 30), ...svgVersPion(88, 60), ...svgVersPion(82, 78));
      shape.lineTo(...svgVersPion(100, 104));
      shape.lineTo(...svgVersPion(76, 98));
      shape.lineTo(...svgVersPion(44, 98));
      shape.lineTo(...svgVersPion(20, 104));
      shape.lineTo(...svgVersPion(38, 78));
      shape.bezierCurveTo(...svgVersPion(32, 60), ...svgVersPion(34, 30), ...svgVersPion(60, 8));
      shape.closePath();

      resultat = {
        corps: creerExtrusionPion(shape),
        contour: creerContourPion(shape),
        yeux: [
          [-0.075, 0.05, 0.095],
          [0.075, 0.05, 0.095],
        ],
      };
      break;
    }
  }

  cachePions.set(astre, resultat);
  return resultat;
}

/** Géométrie partagée de l’amande du Blink (blink-ouvert.svg). */
let cacheBlinkGeo: { corps: THREE.BufferGeometry; contour: THREE.BufferGeometry } | null = null;

export function obtenirGeometriesBlink(): { corps: THREE.BufferGeometry; contour: THREE.BufferGeometry } {
  if (cacheBlinkGeo) return cacheBlinkGeo;

  const shape = new THREE.Shape();
  shape.moveTo(-0.52, 0);
  shape.quadraticCurveTo(0, 0.44, 0.52, 0);
  shape.quadraticCurveTo(0, -0.44, -0.52, 0);
  shape.closePath();

  const corps = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 24,
  });
  corps.translate(0, 0, -0.07);

  const contour = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 24,
  });
  contour.scale(1.1, 1.13, 1);
  contour.translate(0, 0, -0.085);

  cacheBlinkGeo = { corps, contour };
  return cacheBlinkGeo;
}

enregistrerNettoyageCache(() => {
  for (const geom of cacheCases.values()) {
    geom.corps.dispose();
    geom.contour.dispose();
  }
  cacheCases.clear();

  for (const geom of cachePions.values()) {
    geom.corps.dispose();
    geom.contour.dispose();
    geom.anneau?.dispose();
    geom.anneauContour?.dispose();
  }
  cachePions.clear();

  if (cacheBlinkGeo) {
    cacheBlinkGeo.corps.dispose();
    cacheBlinkGeo.contour.dispose();
    cacheBlinkGeo = null;
  }
});
