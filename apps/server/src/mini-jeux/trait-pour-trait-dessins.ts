// Les dessins des bots de « Trait pour trait », inventés pour ce jeu et codés à la main, trait après trait, dans l’ordre où
// quelqu’un les ferait. Feuille de 512 × 512, x vers la droite, y vers le bas. Aucun n’est repris d’ailleurs.
// Les traits sont écrits en points de passage ; `tracer` en fait des points serrés, avec le tremblement d’un doigt.
import { TRAIT_GRILLE } from "@blink/shared";
import type { AleaMiniJeu } from "./contrat.js";

/** Points à plat : x, y, x, y… */
type Points = readonly number[];
export type TraitModele = readonly [couleur: number, taille: number, points: Points];

/** Rangs de la palette du téléphone. Pas de jaune : il est réservé au Blink (DESIGN.md). */
const [NOIR, ROUGE, ORANGE, VIOLET, VERT, BLEU, ROSE, MARRON] = [0, 1, 2, 3, 4, 5, 6, 7] as const;
const [FIN, MOYEN, GROS] = [0, 1, 2] as const;

/** Segments droits. */
const l = (...p: number[]): Points => p;

/** Arc d’ellipse, angles en degrés, 0 à droite, dans le sens des aiguilles d’une montre. */
function o(cx: number, cy: number, rx: number, ry = rx, de = 0, a = 360): Points {
  const pas = Math.max(8, Math.ceil((Math.abs(a - de) / 360) * 28));
  const p: number[] = [];
  for (let i = 0; i <= pas; i++) {
    const t = ((de + ((a - de) * i) / pas) * Math.PI) / 180;
    p.push(cx + rx * Math.cos(t), cy + ry * Math.sin(t));
  }
  return p;
}

/** Courbe douce qui passe par chaque point (Catmull-Rom). */
function c(...p: number[]): Points {
  const n = p.length / 2;
  const en = (i: number, axe: 0 | 1): number => p[2 * Math.max(0, Math.min(n - 1, i)) + axe] as number;
  const sortie: number[] = [en(0, 0), en(0, 1)];
  for (let i = 0; i < n - 1; i++)
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      const un = (axe: 0 | 1): number => {
        const [a, b, d, e] = [en(i - 1, axe), en(i, axe), en(i + 1, axe), en(i + 2, axe)];
        return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3);
      };
      sortie.push(un(0), un(1));
    }
  return sortie;
}

/** Spirale, de l’extérieur vers le centre. */
function spirale(cx: number, cy: number, r: number, tours: number): Points {
  const p: number[] = [];
  const pas = tours * 20;
  for (let i = 0; i <= pas; i++) {
    const t = (i / 20) * 2 * Math.PI + Math.PI / 2;
    const rayon = r * (1 - (0.9 * i) / pas);
    p.push(cx + rayon * Math.cos(t), cy + rayon * Math.sin(t));
  }
  return p;
}

const rayons = (couleur: number, cx: number, cy: number, de: number, a: number, n: number): TraitModele[] =>
  Array.from({ length: n }, (_, i): TraitModele => {
    const t = (i / n) * 2 * Math.PI;
    return [couleur, MOYEN, l(cx + de * Math.cos(t), cy + de * Math.sin(t), cx + a * Math.cos(t), cy + a * Math.sin(t))];
  });

/** Un dessin par mot, le mot écrit comme dans trait-pour-trait-mots.ts. */
export const DESSINS: Readonly<Record<string, readonly TraitModele[]>> = {
  MAISON: [
    [NOIR, MOYEN, l(130, 250, 130, 440, 385, 440, 385, 250)],
    [ROUGE, MOYEN, l(95, 258, 257, 110, 420, 258, 95, 258)],
    [ROUGE, MOYEN, l(335, 178, 335, 115, 370, 115, 370, 208)],
    [MARRON, MOYEN, l(222, 440, 222, 335, 292, 335, 292, 440)],
    [BLEU, FIN, l(318, 292, 362, 292, 362, 338, 318, 338, 318, 292)],
    [BLEU, FIN, l(152, 292, 196, 292, 196, 338, 152, 338, 152, 292)],
  ],
  POISSON: [
    [ORANGE, MOYEN, c(390, 250, 330, 180, 230, 160, 130, 205, 80, 256, 130, 310, 230, 350, 330, 325, 390, 250)],
    [ORANGE, MOYEN, l(385, 252, 460, 180, 445, 256, 460, 330, 388, 256)],
    [NOIR, FIN, o(145, 240, 13)],
    [NOIR, FIN, c(180, 200, 205, 255, 180, 312)],
    [ORANGE, FIN, c(225, 165, 265, 110, 310, 172)],
    [BLEU, FIN, o(60, 165, 12)],
    [BLEU, FIN, o(82, 110, 18)],
  ],
  SOLEIL: [[ORANGE, GROS, o(256, 256, 82)], ...rayons(ORANGE, 256, 256, 130, 200, 10)],
  ARBRE: [
    [MARRON, MOYEN, c(225, 450, 238, 380, 232, 300)],
    [MARRON, MOYEN, c(300, 450, 284, 380, 290, 300)],
    [VERT, MOYEN, c(232, 305, 150, 315, 100, 260, 130, 195, 160, 180, 160, 110, 235, 75, 300, 85, 365, 110, 370, 180, 420, 215, 400, 290, 290, 305)],
    [MARRON, MOYEN, l(262, 300, 262, 235, 305, 200)],
    [MARRON, MOYEN, l(262, 262, 220, 215)],
    [VERT, MOYEN, l(120, 452, 410, 452)],
  ],
  CHAT: [
    [NOIR, MOYEN, c(160, 170, 110, 260, 145, 370, 256, 415, 367, 370, 402, 260, 352, 170)],
    [NOIR, MOYEN, l(160, 172, 135, 75, 215, 135, 256, 130, 297, 135, 377, 75, 352, 172)],
    [VERT, MOYEN, o(200, 250, 16, 22)],
    [VERT, MOYEN, o(312, 250, 16, 22)],
    [ROSE, MOYEN, l(238, 305, 274, 305, 256, 325, 238, 305)],
    [NOIR, FIN, c(256, 328, 240, 355, 210, 345)],
    [NOIR, FIN, c(256, 328, 272, 355, 302, 345)],
    [NOIR, FIN, l(180, 315, 65, 295)],
    [NOIR, FIN, l(180, 335, 65, 350)],
    [NOIR, FIN, l(332, 315, 447, 295)],
    [NOIR, FIN, l(332, 335, 447, 350)],
  ],
  FLEUR: [
    [ORANGE, GROS, o(256, 175, 22)],
    [ROSE, MOYEN, c(225, 145, 200, 60, 256, 45, 312, 60, 287, 145)],
    [ROSE, MOYEN, c(292, 150, 370, 100, 395, 160, 375, 210, 298, 195)],
    [ROSE, MOYEN, c(292, 205, 340, 270, 290, 305, 256, 290, 256, 218)],
    [ROSE, MOYEN, c(250, 218, 215, 305, 165, 280, 170, 230, 218, 205)],
    [ROSE, MOYEN, c(215, 195, 130, 205, 115, 150, 145, 100, 220, 150)],
    [VERT, MOYEN, c(256, 300, 262, 380, 252, 470)],
    [VERT, MOYEN, c(258, 420, 300, 350, 365, 345, 335, 405, 258, 425)],
  ],
  BATEAU: [
    [MARRON, MOYEN, l(80, 330, 432, 330, 370, 410, 145, 410, 80, 330)],
    [NOIR, MOYEN, l(250, 330, 250, 70)],
    [ROUGE, MOYEN, l(265, 85, 400, 300, 265, 300, 265, 85)],
    [ORANGE, MOYEN, l(235, 125, 125, 300, 235, 300, 235, 125)],
    [BLEU, MOYEN, c(35, 435, 80, 415, 125, 440, 170, 460, 215, 435, 260, 418, 305, 440, 350, 460, 395, 435, 440, 418, 480, 440)],
  ],
  VOITURE: [
    [ROUGE, MOYEN, l(100, 350, 50, 350, 50, 270, 130, 255, 185, 175, 335, 175, 395, 255, 465, 275, 465, 350, 415, 350)],
    [ROUGE, MOYEN, l(195, 350, 320, 350)],
    [NOIR, MOYEN, o(148, 352, 45)],
    [NOIR, MOYEN, o(368, 352, 45)],
    [BLEU, FIN, l(165, 250, 200, 198, 250, 198, 250, 250, 165, 250)],
    [BLEU, FIN, l(272, 250, 272, 198, 325, 198, 362, 250, 272, 250)],
    [ORANGE, MOYEN, o(445, 298, 8)],
  ],
  ESCARGOT: [
    [MARRON, MOYEN, spirale(285, 255, 125, 3)],
    [ORANGE, MOYEN, c(445, 400, 380, 385, 285, 385, 190, 385, 155, 340, 150, 260, 120, 225, 80, 245, 75, 300, 95, 370, 150, 412, 250, 415, 445, 402)],
    [ORANGE, FIN, l(100, 232, 70, 160)],
    [ORANGE, FIN, l(130, 230, 145, 155)],
    [NOIR, MOYEN, o(68, 152, 6)],
    [NOIR, MOYEN, o(147, 147, 6)],
    [NOIR, FIN, c(80, 305, 95, 318, 112, 312)],
  ],
  PARAPLUIE: [
    [BLEU, MOYEN, o(256, 250, 190, 170, 180, 360)],
    [BLEU, MOYEN, c(66, 250, 98, 220, 130, 250, 162, 220, 194, 250, 225, 220, 256, 250, 288, 220, 319, 250, 351, 220, 382, 250, 414, 220, 446, 250)],
    [BLEU, FIN, c(256, 82, 200, 150, 194, 245)],
    [BLEU, FIN, c(256, 82, 312, 150, 319, 245)],
    [NOIR, MOYEN, c(256, 245, 256, 340, 256, 420, 235, 455, 200, 440, 195, 410)],
    [NOIR, MOYEN, l(256, 80, 256, 50)],
  ],
  CLE: [
    [ORANGE, MOYEN, o(135, 256, 75)],
    [ORANGE, MOYEN, o(135, 256, 32)],
    [ORANGE, MOYEN, l(210, 240, 455, 240, 455, 325, 425, 325, 425, 278, 390, 278, 390, 325, 360, 325, 360, 272, 210, 272)],
  ],
  ETOILE: [[ORANGE, MOYEN, l(256, 50, 311, 190, 460, 196, 344, 290, 384, 435, 256, 352, 128, 435, 168, 290, 52, 196, 201, 190, 256, 50)]],
  COEUR: [[ROUGE, GROS, c(256, 165, 225, 95, 150, 75, 85, 125, 85, 215, 150, 315, 256, 420, 362, 315, 427, 215, 427, 125, 362, 75, 287, 95, 256, 165)]],
  SAPIN: [
    [VERT, MOYEN, l(256, 50, 175, 165, 225, 165, 130, 280, 200, 280, 90, 405, 422, 405, 312, 280, 382, 280, 287, 165, 337, 165, 256, 50)],
    [MARRON, MOYEN, l(230, 408, 230, 465, 282, 465, 282, 408)],
  ],
  FUSEE: [
    [NOIR, MOYEN, c(190, 350, 180, 220, 210, 120, 256, 50, 302, 120, 332, 220, 322, 350)],
    [NOIR, MOYEN, l(188, 350, 324, 350)],
    [ROUGE, MOYEN, l(186, 270, 120, 370, 190, 345)],
    [ROUGE, MOYEN, l(326, 270, 392, 370, 322, 345)],
    [BLEU, MOYEN, o(256, 200, 32)],
    [ORANGE, MOYEN, l(210, 365, 200, 440, 232, 405, 256, 475, 280, 405, 312, 440, 302, 365)],
    [ROUGE, FIN, l(202, 135, 310, 135)],
  ],
  MONTGOLFIERE: [
    [VIOLET, MOYEN, c(215, 340, 130, 260, 105, 170, 165, 75, 256, 45, 347, 75, 407, 170, 382, 260, 297, 340)],
    [VIOLET, MOYEN, l(215, 340, 297, 340)],
    [ORANGE, MOYEN, c(256, 48, 190, 120, 185, 230, 235, 338)],
    [ORANGE, MOYEN, c(256, 48, 322, 120, 327, 230, 277, 338)],
    [NOIR, FIN, l(218, 342, 226, 405)],
    [NOIR, FIN, l(294, 342, 286, 405)],
    [MARRON, MOYEN, l(218, 405, 294, 405, 286, 465, 226, 465, 218, 405)],
  ],
  // Un cèpe des bois : chapeau brun, pied large, lamelles, brins d’herbe.
  CHAMPIGNON: [
    [MARRON, MOYEN, c(75, 265, 105, 160, 200, 95, 300, 90, 395, 150, 437, 260)],
    [MARRON, MOYEN, c(75, 265, 160, 285, 256, 290, 352, 285, 437, 260)],
    [MARRON, MOYEN, c(212, 292, 205, 360, 170, 425, 200, 452, 318, 452, 342, 425, 307, 360, 300, 292)],
    [MARRON, FIN, l(150, 265, 168, 235)],
    [MARRON, FIN, l(225, 272, 232, 238)],
    [MARRON, FIN, l(300, 270, 293, 238)],
    [MARRON, FIN, l(365, 262, 347, 235)],
    [VERT, MOYEN, l(85, 455, 100, 395, 118, 455, 140, 410, 155, 455)],
    [VERT, MOYEN, l(360, 455, 378, 405, 395, 455, 420, 395, 435, 455)],
  ],
  POMME: [
    [ROUGE, MOYEN, c(256, 165, 200, 135, 125, 160, 95, 250, 125, 360, 195, 440, 256, 425, 317, 440, 387, 360, 417, 250, 387, 160, 312, 135, 256, 165)],
    [MARRON, MOYEN, c(256, 165, 258, 115, 280, 70)],
    [VERT, MOYEN, c(268, 115, 310, 65, 375, 70, 335, 120, 268, 118)],
  ],
  GLACE: [
    [ORANGE, MOYEN, l(165, 260, 256, 475, 347, 260, 165, 260)],
    [ORANGE, FIN, l(200, 340, 285, 262)],
    [ORANGE, FIN, l(228, 405, 340, 278)],
    [ORANGE, FIN, l(312, 340, 227, 262)],
    [ROSE, MOYEN, c(160, 258, 130, 200, 175, 140, 215, 150)],
    [ROSE, MOYEN, c(352, 258, 382, 200, 337, 140, 297, 150)],
    [MARRON, MOYEN, c(200, 165, 185, 90, 256, 45, 327, 90, 312, 165, 256, 180, 200, 165)],
  ],
  LUNETTES: [
    [NOIR, MOYEN, o(150, 270, 78)],
    [NOIR, MOYEN, o(362, 270, 78)],
    [NOIR, MOYEN, c(228, 260, 256, 235, 284, 260)],
    [NOIR, MOYEN, l(74, 255, 35, 175, 65, 155)],
    [NOIR, MOYEN, l(438, 255, 477, 175, 447, 155)],
    [BLEU, FIN, l(115, 285, 165, 230)],
    [BLEU, FIN, l(327, 285, 377, 230)],
  ],
  CACTUS: [
    [VERT, MOYEN, c(215, 400, 212, 250, 215, 120, 256, 75, 297, 120, 300, 250, 297, 400)],
    [VERT, MOYEN, c(213, 300, 150, 300, 115, 260, 115, 190, 140, 170, 162, 190, 165, 245, 213, 252)],
    [VERT, MOYEN, c(299, 260, 350, 260, 390, 225, 390, 150, 367, 130, 345, 150, 340, 205, 299, 212)],
    [ORANGE, MOYEN, l(165, 400, 347, 400, 325, 475, 187, 475, 165, 400)],
    [NOIR, FIN, l(240, 170, 255, 185)],
    [NOIR, FIN, l(270, 250, 255, 265)],
    [NOIR, FIN, l(240, 325, 255, 340)],
  ],
  BOUGIE: [
    [VIOLET, MOYEN, l(205, 440, 205, 215, 307, 215, 307, 440)],
    [NOIR, FIN, l(256, 215, 256, 175)],
    [ORANGE, MOYEN, c(256, 180, 215, 145, 235, 95, 262, 45, 285, 100, 297, 145, 256, 180)],
    [MARRON, MOYEN, c(130, 440, 150, 475, 256, 480, 362, 475, 382, 440, 130, 440)],
    [VIOLET, FIN, c(225, 218, 228, 270, 238, 268, 242, 218)],
    [ORANGE, FIN, l(165, 95, 125, 70)],
    [ORANGE, FIN, l(347, 95, 387, 70)],
    [ORANGE, FIN, l(160, 150, 115, 155)],
    [ORANGE, FIN, l(352, 150, 397, 155)],
  ],
  SERPENT: [
    [VERT, GROS, c(80, 420, 160, 440, 240, 410, 220, 345, 140, 320, 130, 260, 200, 235, 300, 255, 370, 225, 355, 160, 290, 145)],
    [NOIR, FIN, o(300, 142, 4)],
    [ROUGE, FIN, l(272, 145, 225, 140, 200, 120)],
    [ROUGE, FIN, l(225, 140, 200, 158)],
  ],
  CHAPEAU: [
    [NOIR, MOYEN, o(256, 370, 205, 45)],
    [NOIR, MOYEN, c(150, 358, 155, 250, 175, 150, 256, 130, 337, 150, 357, 250, 362, 358)],
    [VIOLET, GROS, c(172, 312, 256, 330, 340, 312)],
  ],
  PAPILLON: [
    [NOIR, GROS, l(256, 160, 256, 365)],
    [ORANGE, MOYEN, c(242, 235, 180, 95, 80, 85, 60, 180, 120, 260, 242, 255)],
    [ORANGE, MOYEN, c(270, 235, 332, 95, 432, 85, 452, 180, 392, 260, 270, 255)],
    [BLEU, MOYEN, c(242, 275, 140, 290, 105, 370, 165, 425, 225, 385, 242, 310)],
    [BLEU, MOYEN, c(270, 275, 372, 290, 407, 370, 347, 425, 287, 385, 270, 310)],
    [NOIR, FIN, c(250, 145, 235, 95, 200, 70)],
    [NOIR, FIN, c(262, 145, 277, 95, 312, 70)],
    [ROSE, MOYEN, o(135, 170, 20)],
    [ROSE, MOYEN, o(377, 170, 20)],
  ],
  IGLOO: [
    [BLEU, MOYEN, o(256, 400, 200, 250, 180, 360)],
    [BLEU, MOYEN, l(40, 402, 472, 402)],
    [NOIR, MOYEN, o(256, 402, 62, 105, 180, 360)],
    [BLEU, FIN, l(72, 318, 200, 318)],
    [BLEU, FIN, l(312, 318, 440, 318)],
    [BLEU, FIN, l(112, 232, 400, 232)],
    [BLEU, FIN, l(256, 155, 256, 230)],
    [BLEU, FIN, l(170, 235, 170, 315)],
    [BLEU, FIN, l(342, 235, 342, 315)],
    [BLEU, FIN, l(122, 320, 122, 398)],
    [BLEU, FIN, l(390, 320, 390, 398)],
  ],
  TASSE: [
    [BLEU, MOYEN, c(110, 220, 115, 330, 160, 405, 250, 410, 335, 405, 375, 330, 380, 220)],
    [BLEU, MOYEN, o(245, 220, 135, 26)],
    [BLEU, MOYEN, c(378, 250, 455, 240, 460, 310, 420, 350, 362, 350)],
    [MARRON, MOYEN, o(245, 442, 175, 18)],
    [NOIR, FIN, c(190, 175, 170, 145, 205, 115, 185, 75)],
    [NOIR, FIN, c(245, 175, 225, 145, 260, 115, 240, 75)],
    [NOIR, FIN, c(300, 175, 280, 145, 315, 115, 295, 75)],
  ],
  CERISE: [
    [ROUGE, GROS, o(165, 365, 58)],
    [ROUGE, GROS, o(345, 385, 58)],
    [VERT, MOYEN, c(170, 290, 200, 180, 290, 80)],
    [VERT, MOYEN, c(345, 308, 335, 180, 290, 80)],
    [VERT, MOYEN, c(290, 80, 350, 45, 430, 75, 370, 125, 290, 82)],
  ],
  VELO: [
    [NOIR, MOYEN, o(130, 345, 85)],
    [NOIR, MOYEN, o(385, 345, 85)],
    [ROUGE, MOYEN, l(130, 345, 195, 215, 345, 215, 250, 345, 130, 345)],
    [ROUGE, MOYEN, l(250, 345, 185, 185)],
    [ROUGE, MOYEN, l(385, 345, 335, 165)],
    [NOIR, MOYEN, l(150, 183, 220, 183)],
    [NOIR, MOYEN, c(335, 165, 375, 150, 405, 175)],
    [NOIR, MOYEN, l(235, 375, 265, 315)],
  ],
  PLUIE: [
    [NOIR, MOYEN, c(130, 250, 70, 235, 70, 170, 130, 155, 155, 85, 245, 75, 285, 120, 360, 100, 400, 160, 450, 185, 430, 245, 370, 250, 130, 250)],
    [BLEU, MOYEN, l(140, 290, 120, 345)],
    [BLEU, MOYEN, l(210, 290, 190, 345)],
    [BLEU, MOYEN, l(280, 290, 260, 345)],
    [BLEU, MOYEN, l(350, 290, 330, 345)],
    [BLEU, MOYEN, l(170, 380, 150, 435)],
    [BLEU, MOYEN, l(240, 380, 220, 435)],
    [BLEU, MOYEN, l(310, 380, 290, 435)],
    [BLEU, MOYEN, l(380, 380, 360, 435)],
  ],
  "ARC-EN-CIEL": [
    [ROUGE, GROS, o(256, 390, 205, 250, 180, 360)],
    [ORANGE, GROS, o(256, 390, 172, 214, 180, 360)],
    [VERT, GROS, o(256, 390, 139, 178, 180, 360)],
    [BLEU, GROS, o(256, 390, 106, 142, 180, 360)],
    [VIOLET, GROS, o(256, 390, 73, 106, 180, 360)],
  ],
  // Un drap jeté sur quelqu’un, bras levés.
  FANTOME: [
    [NOIR, MOYEN, c(135, 440, 140, 330, 70, 300, 45, 235, 90, 225, 160, 250, 175, 130, 256, 70, 337, 130, 352, 250, 422, 225, 467, 235, 442, 300, 372, 330, 377, 440)],
    [NOIR, MOYEN, c(135, 440, 175, 415, 215, 445, 256, 415, 297, 445, 337, 415, 377, 440)],
    [NOIR, MOYEN, o(222, 190, 9, 16)],
    [NOIR, MOYEN, o(292, 190, 9, 16)],
    [NOIR, MOYEN, o(257, 262, 16, 24)],
  ],
  ESCALIER: [
    [MARRON, MOYEN, l(60, 440, 60, 380, 135, 380, 135, 320, 210, 320, 210, 260, 285, 260, 285, 200, 360, 200, 360, 140, 450, 140, 450, 440, 60, 440)],
    [NOIR, MOYEN, l(60, 290, 360, 50, 450, 50)],
    [NOIR, FIN, l(97, 375, 97, 262)],
    [NOIR, FIN, l(247, 255, 247, 142)],
    [NOIR, FIN, l(405, 135, 405, 52)],
  ],
  ECHELLE: [
    [MARRON, MOYEN, l(195, 465, 215, 45)],
    [MARRON, MOYEN, l(325, 465, 305, 45)],
    [MARRON, MOYEN, l(200, 400, 320, 400)],
    [MARRON, MOYEN, l(203, 330, 317, 330)],
    [MARRON, MOYEN, l(206, 260, 314, 260)],
    [MARRON, MOYEN, l(209, 190, 311, 190)],
    [MARRON, MOYEN, l(212, 120, 308, 120)],
  ],
  CADEAU: [
    [VIOLET, MOYEN, l(110, 245, 110, 440, 402, 440, 402, 245)],
    [VIOLET, MOYEN, l(85, 180, 427, 180, 427, 245, 85, 245, 85, 180)],
    [ROUGE, MOYEN, l(235, 180, 235, 440)],
    [ROUGE, MOYEN, l(277, 180, 277, 440)],
    [ROUGE, MOYEN, c(256, 178, 180, 165, 140, 105, 190, 70, 240, 110, 256, 178)],
    [ROUGE, MOYEN, c(256, 178, 332, 165, 372, 105, 322, 70, 272, 110, 256, 178)],
  ],
  "CERF-VOLANT": [
    [ROUGE, MOYEN, l(300, 45, 430, 160, 270, 330, 185, 150, 300, 45)],
    [NOIR, FIN, l(300, 45, 270, 330)],
    [NOIR, FIN, l(185, 150, 430, 160)],
    [NOIR, FIN, c(270, 330, 210, 370, 225, 420, 160, 430, 110, 475)],
    [BLEU, MOYEN, l(195, 355, 232, 395, 200, 402, 240, 362, 195, 355)],
    [BLEU, MOYEN, l(165, 408, 188, 455, 150, 450, 195, 418, 165, 408)],
  ],
  TENTE: [
    [BLEU, MOYEN, l(60, 420, 256, 95, 452, 420, 60, 420)],
    [BLEU, MOYEN, l(256, 95, 200, 420)],
    [BLEU, MOYEN, l(256, 95, 312, 420)],
    [NOIR, FIN, l(100, 352, 30, 440)],
    [NOIR, FIN, l(412, 352, 482, 440)],
    [VERT, MOYEN, l(25, 448, 487, 448)],
    [ORANGE, MOYEN, o(410, 95, 32)],
  ],
  CAROTTE: [
    [ORANGE, MOYEN, c(170, 175, 185, 270, 225, 390, 256, 470, 287, 390, 327, 270, 342, 175, 256, 150, 170, 175)],
    [VERT, MOYEN, c(250, 150, 200, 100, 165, 45)],
    [VERT, MOYEN, l(256, 150, 256, 35)],
    [VERT, MOYEN, c(262, 150, 312, 100, 347, 45)],
    [ORANGE, FIN, l(185, 235, 240, 242)],
    [ORANGE, FIN, l(322, 290, 270, 296)],
    [ORANGE, FIN, l(214, 350, 255, 355)],
  ],
  LUNE: [
    [NOIR, MOYEN, c(300, 60, 190, 95, 130, 190, 135, 310, 205, 410, 320, 445, 400, 425)],
    [NOIR, MOYEN, c(400, 425, 320, 385, 265, 310, 250, 215, 270, 120, 300, 60)],
    [ORANGE, FIN, l(390, 130, 390, 180)],
    [ORANGE, FIN, l(365, 155, 415, 155)],
    [ORANGE, FIN, l(430, 270, 430, 310)],
    [ORANGE, FIN, l(410, 290, 450, 290)],
    [ORANGE, FIN, l(75, 90, 75, 130)],
    [ORANGE, FIN, l(55, 110, 95, 110)],
  ],
  ARAIGNEE: [
    [NOIR, FIN, l(256, 25, 256, 200)],
    [NOIR, GROS, o(256, 295, 60, 65)],
    [NOIR, GROS, o(256, 215, 16)],
    [NOIR, FIN, l(205, 260, 130, 190, 80, 250)],
    [NOIR, FIN, l(195, 290, 110, 260, 55, 340)],
    [NOIR, FIN, l(197, 320, 120, 330, 75, 420)],
    [NOIR, FIN, l(210, 345, 155, 395, 140, 470)],
    [NOIR, FIN, l(307, 260, 382, 190, 432, 250)],
    [NOIR, FIN, l(317, 290, 402, 260, 457, 340)],
    [NOIR, FIN, l(315, 320, 392, 330, 437, 420)],
    [NOIR, FIN, l(302, 345, 357, 395, 372, 470)],
  ],
  // Vue d’en haut : la carapace à écailles, les quatre pattes, la tête, la queue.
  TORTUE: [
    [MARRON, MOYEN, o(256, 270, 110, 135)],
    [VERT, MOYEN, c(228, 135, 222, 70, 256, 45, 290, 70, 284, 135)],
    [VERT, MOYEN, c(165, 190, 95, 140, 70, 175, 100, 215, 150, 235)],
    [VERT, MOYEN, c(347, 190, 417, 140, 442, 175, 412, 215, 362, 235)],
    [VERT, MOYEN, c(155, 325, 95, 365, 100, 405, 140, 400, 180, 370)],
    [VERT, MOYEN, c(357, 325, 417, 365, 412, 405, 372, 400, 332, 370)],
    [VERT, MOYEN, l(246, 406, 256, 450, 266, 406)],
    [MARRON, FIN, l(222, 215, 290, 215, 318, 270, 290, 325, 222, 325, 194, 270, 222, 215)],
    [MARRON, FIN, l(222, 215, 190, 165)],
    [MARRON, FIN, l(290, 215, 322, 165)],
    [MARRON, FIN, l(222, 325, 190, 375)],
    [MARRON, FIN, l(290, 325, 322, 375)],
    [NOIR, FIN, o(243, 85, 3)],
    [NOIR, FIN, o(269, 85, 3)],
  ],
  VOLCAN: [
    [MARRON, MOYEN, c(50, 445, 130, 340, 200, 200)],
    [MARRON, MOYEN, c(462, 445, 382, 340, 312, 200)],
    [MARRON, MOYEN, l(50, 447, 462, 447)],
    [ROUGE, MOYEN, c(200, 200, 215, 270, 235, 235, 256, 320, 277, 235, 297, 270, 312, 200, 256, 190, 200, 200)],
    [ORANGE, MOYEN, c(240, 180, 225, 110, 165, 85)],
    [ORANGE, MOYEN, l(256, 175, 256, 55)],
    [ORANGE, MOYEN, c(272, 180, 287, 110, 347, 85)],
    [NOIR, FIN, c(170, 60, 190, 25, 230, 35, 260, 15, 300, 30, 335, 25, 350, 60)],
  ],
  LETTRE: [
    [NOIR, MOYEN, l(65, 135, 447, 135, 447, 390, 65, 390, 65, 135)],
    [NOIR, MOYEN, l(65, 137, 256, 285, 447, 137)],
    [NOIR, FIN, l(68, 387, 205, 250)],
    [NOIR, FIN, l(444, 387, 307, 250)],
    [ROUGE, MOYEN, c(256, 312, 240, 290, 222, 305, 256, 345, 290, 305, 272, 290, 256, 312)],
  ],
};

/** Le bot n’a de dessin pour aucun de ses mots : il sèche, et le dit. */
export const POINT_D_INTERROGATION: readonly TraitModele[] = [
  [NOIR, MOYEN, c(170, 165, 185, 95, 256, 65, 330, 95, 340, 165, 300, 225, 258, 265, 256, 340)],
  [NOIR, GROS, l(256, 415, 257, 416)],
];

/** Écart entre deux points d’un trait, en unités de la grille. */
const PAS = 11;

export interface TraitTrace {
  couleur: number;
  taille: number;
  points: number[];
  longueur: number;
}

/**
 * Le dessin comme un doigt le ferait : jamais deux fois pareil. Un peu plus grand ou plus petit, un peu décalé, et un
 * tremblement lent qui suit le trait.
 */
export function tracer(modele: readonly TraitModele[], alea: Pick<AleaMiniJeu, "suivant">): TraitTrace[] {
  const entre = (a: number, b: number): number => a + alea.suivant() * (b - a);
  const echelle = entre(0.88, 1);
  const [dx, dy] = [entre(-12, 12), entre(-12, 12)];
  const milieu = TRAIT_GRILLE / 2;
  const borner = (v: number): number => Math.max(6, Math.min(TRAIT_GRILLE - 7, v));
  return modele.map(([couleur, taille, p]) => {
    const phases = [entre(0, 6.3), entre(0, 6.3), entre(0, 6.3), entre(0, 6.3)] as const;
    const ampleur = entre(1.6, 3.2);
    const points: number[] = [];
    let parcouru = 0;
    const poser = (x: number, y: number): void => {
      const tx = ampleur * (Math.sin(parcouru / 31 + phases[0]) + 0.5 * Math.sin(parcouru / 13 + phases[1]));
      const ty = ampleur * (Math.sin(parcouru / 29 + phases[2]) + 0.5 * Math.sin(parcouru / 11 + phases[3]));
      points.push(Math.round(borner(milieu + (x - milieu) * echelle + dx + tx)), Math.round(borner(milieu + (y - milieu) * echelle + dy + ty)));
    };
    poser(p[0] as number, p[1] as number);
    for (let i = 2; i + 1 < p.length; i += 2) {
      const [x0, y0, x1, y1] = [p[i - 2] as number, p[i - 1] as number, p[i] as number, p[i + 1] as number];
      const d = Math.hypot(x1 - x0, y1 - y0);
      const n = Math.max(1, Math.round(d / PAS));
      for (let k = 1; k <= n; k++) {
        parcouru += d / n;
        poser(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n);
      }
    }
    return { couleur, taille, points, longueur: parcouru };
  });
}
