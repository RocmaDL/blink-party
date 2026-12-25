"""Case de la Serre : une arche vert pomme (la silhouette d’une serre), pousse à deux feuilles."""
import math

from cases import FINITION, arrondi, socle  # noqa: F401


def feuille(sens):
    """Feuille pleine, du pied de la tige vers le haut et le côté."""
    a = math.radians(38)
    pts = []
    for i in range(19):
        t = i / 9 if i <= 9 else (18 - i) / 9
        u = 0.66 * t
        v = (0.21 if i <= 9 else -0.13) * math.sin(math.pi * t ** 0.85)
        pts.append((sens * (u * math.cos(a) - v * math.sin(a)), u * math.sin(a) + v * math.cos(a)))
    pts = pts[:-1]
    return pts if sens < 0 else pts[::-1]


def construire():
    arche = [(0.98 * math.cos(math.pi * i / 22), 0.02 + 0.98 * math.sin(math.pi * i / 22)) for i in range(23)]
    contour = arche + arrondi([(-0.98, -0.40), (-0.98, -0.94), (0.98, -0.94), (0.98, -0.40)], 0.30, 5)[6:18]
    m = socle("case_serre", contour, "C8F290", "F1FFDC", "7FA94C")
    m.plaque(arrondi([(-0.075, -0.68), (0.075, -0.68), (0.06, 0.06), (-0.06, 0.06)], 0.04, 2), 0.10, "nuit", position=(0, 0, 0.05), biseau=0.02)
    for s in (-1, 1):
        m.plaque(feuille(s), 0.10, "nuit", position=(s * 0.01, -0.08 + 0.05 * s, 0.052), biseau=0.02)
    return m
