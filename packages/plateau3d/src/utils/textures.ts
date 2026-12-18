import type { TypeCase } from "@blink/shared";
import * as THREE from "three";
import { COULEURS_DA } from "../constantes-3d.js";
import { enregistrerNettoyageCache } from "./ressources.js";

/** Cache global des textures de symboles de cases pour éviter toute recréation GPU. */
const cacheTexturesCases = new Map<string, THREE.CanvasTexture>();

enregistrerNettoyageCache(() => {
  for (const texture of cacheTexturesCases.values()) {
    texture.dispose();
  }
  cacheTexturesCases.clear();
});

/** Dessine le symbole SVG officiel de chaque type de case sur un canvas 256×256. */
function dessinerSymboleCase(ctx: CanvasRenderingContext2D, typeCase: TypeCase): void {
  const s = 256 / 120; // Échelle depuis la boîte SVG 120×120
  ctx.save();
  ctx.scale(s, s);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (typeCase) {
    case "bleue": {
      // Anneau intérieur clair + signe « + » nuit
      ctx.strokeStyle = COULEURS_DA.caseBleueClair;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(60, 60, 35, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = COULEURS_DA.nuit;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(60, 40);
      ctx.lineTo(60, 80);
      ctx.moveTo(40, 60);
      ctx.lineTo(80, 60);
      ctx.stroke();
      break;
    }

    case "rouge": {
      // Anneau intérieur clair + signe « − » nuit
      ctx.strokeStyle = COULEURS_DA.storeClair;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(60, 60, 35, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = COULEURS_DA.nuit;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(40, 60);
      ctx.lineTo(80, 60);
      ctx.stroke();
      break;
    }

    case "boutique": {
      // Cadre intérieur clair + devanture à auvent festonné (case-boutique.svg)
      ctx.strokeStyle = COULEURS_DA.boutiqueClair;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(24, 24, 72, 72, 14);
      ctx.stroke();

      // Auvent rayé
      ctx.strokeStyle = COULEURS_DA.nuit;
      ctx.lineWidth = 4.5;
      ctx.strokeRect(34, 36, 52, 14);

      ctx.fillStyle = COULEURS_DA.nuit;
      for (const x of [34, 47, 60, 73]) {
        ctx.fillRect(x, 36, 6.5, 14);
      }

      // Festons de l’auvent
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(40.5 + i * 13, 50, 6.5, 0, Math.PI);
        ctx.fill();
      }

      // Vitrine et porte
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(38, 64, 44, 24, 3);
      ctx.stroke();
      ctx.fillRect(54, 70, 12, 18);
      break;
    }

    case "chaos": {
      // Spirale nuit lisible (case-chaos.svg)
      ctx.strokeStyle = COULEURS_DA.nuit;
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      const tours = 2.6;
      const points = 120;
      for (let i = 0; i <= points; i++) {
        const t = i / points;
        const angle = t * tours * Math.PI * 2;
        const rayon = t * 34;
        const px = 60 + Math.cos(angle) * rayon;
        const py = 60 + Math.sin(angle) * rayon;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      break;
    }

    case "cadeau": {
      // Boîte cadeau avec ruban et nœud en nuit sur fond brume
      ctx.strokeStyle = COULEURS_DA.lampe;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(60, 60, 32, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = COULEURS_DA.nuit;
      ctx.fillStyle = COULEURS_DA.nuit;
      ctx.lineWidth = 5.5;

      // Couvercle + boîte
      ctx.strokeRect(36, 46, 48, 12);
      ctx.strokeRect(40, 58, 40, 26);

      // Ruban vertical
      ctx.fillRect(56.5, 46, 7, 38);

      // Boucles du nœud
      ctx.beginPath();
      ctx.ellipse(52, 39, 8, 5.5, -0.35, 0, Math.PI * 2);
      ctx.ellipse(68, 39, 8, 5.5, 0.35, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case "vol_blink": {
      // Pastille brume claire au centre pour garder un contraste fort sur #6A4BD6
      ctx.fillStyle = COULEURS_DA.lampe;
      ctx.strokeStyle = COULEURS_DA.nuit;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(60, 63, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Œil fermé + flèche/pince symbolisant le vol d’un Blink (jamais d’émoji, jamais de sang)
      ctx.strokeStyle = COULEURS_DA.nuit;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(41, 61);
      ctx.quadraticCurveTo(60, 76, 79, 61);
      ctx.stroke();

      // Cils vers le bas
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(48, 68);
      ctx.lineTo(45, 75);
      ctx.moveTo(60, 70);
      ctx.lineTo(60, 78);
      ctx.moveTo(72, 68);
      ctx.lineTo(75, 75);
      ctx.stroke();

      // Petite pince stylisée au-dessus
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(50, 44);
      ctx.lineTo(60, 54);
      ctx.lineTo(70, 44);
      ctx.stroke();
      break;
    }

    case "blink": {
      // Icône du Blink (œil ouvert jaune sur disque jaune, contour nuit, pupille nuit, reflet lampe)
      ctx.strokeStyle = COULEURS_DA.nuit;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(41, 44);
      ctx.lineTo(37, 34);
      ctx.moveTo(60, 39);
      ctx.lineTo(60, 29);
      ctx.moveTo(79, 44);
      ctx.lineTo(83, 34);
      ctx.stroke();

      ctx.fillStyle = COULEURS_DA.blink;
      ctx.beginPath();
      ctx.moveTo(22, 62);
      ctx.quadraticCurveTo(60, 28, 98, 62);
      ctx.quadraticCurveTo(60, 96, 22, 62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = COULEURS_DA.nuit;
      ctx.beginPath();
      ctx.arc(60, 62, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = COULEURS_DA.lampe;
      ctx.beginPath();
      ctx.arc(65, 57, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

/**
 * Retourne la CanvasTexture partagée pour le symbole d’un type de case.
 * Générée paresseusement côté client et mise en cache.
 */
export function obtenirTextureCase(typeCase: TypeCase): THREE.CanvasTexture | null {
  if (typeof document === "undefined") {
    return null;
  }
  const existante = cacheTexturesCases.get(typeCase);
  if (existante) {
    return existante;
  }

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  ctx.clearRect(0, 0, 256, 256);
  dessinerSymboleCase(ctx, typeCase);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  cacheTexturesCases.set(typeCase, texture);
  return texture;
}
