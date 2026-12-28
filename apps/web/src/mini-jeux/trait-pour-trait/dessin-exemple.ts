// Le dessin de l’introduction, fait pour ce jeu : une planète à anneau, plantée au potager, avec sa pousse.
import type { TraitLocal } from "./logique";

function arc(cx: number, cy: number, rx: number, ry: number, de: number, a: number, incline = 0): number[] {
  const n = Math.max(8, Math.round((Math.abs(a - de) * Math.max(rx, ry)) / 700));
  const [c, s] = [Math.cos((incline * Math.PI) / 180), Math.sin((incline * Math.PI) / 180)];
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = ((de + ((a - de) * i) / n) * Math.PI) / 180;
    // Un léger tremblé : c’est une main qui dessine.
    const r = 1 + 0.01 * Math.sin(i * 0.8);
    const [x, y] = [rx * r * Math.cos(t), ry * r * Math.sin(t)];
    return [Math.round(cx + x * c - y * s), Math.round(cy + x * s + y * c)];
  }).flat();
}

const TRAITS: Omit<TraitLocal, "id">[] = [
  { couleur: 2, taille: 1, points: arc(256, 290, 112, 108, -80, 285) },
  { couleur: 0, taille: 1, points: arc(256, 290, 196, 46, 218, -38, -14) },
  { couleur: 2, taille: 0, points: arc(222, 250, 20, 16, 0, 385) },
  { couleur: 2, taille: 0, points: arc(300, 346, 14, 11, 0, 390) },
  { couleur: 4, taille: 1, points: [262, 180, 262, 160, 258, 138, 250, 118, 246, 104] },
  { couleur: 4, taille: 1, points: [250, 118, 226, 112, 206, 92, 200, 70, 224, 74, 242, 90, 250, 116] },
  { couleur: 4, taille: 1, points: [249, 112, 262, 88, 286, 74, 310, 74, 304, 98, 282, 114, 252, 118] },
  { couleur: 7, taille: 2, points: [70, 452, 130, 442, 200, 448, 270, 440, 340, 448, 400, 442, 446, 450] },
];
export const DESSIN_EXEMPLE: TraitLocal[] = TRAITS.map((t, i) => ({ id: i + 1, ...t }));
