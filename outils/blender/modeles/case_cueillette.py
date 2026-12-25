"""Case de la Cueillette : un contour de pomme mandarine, pomme nuit et sa feuille verte."""
import math

from cases import FINITION, socle  # noqa: F401


def pomme(r, n=52):
    """Contour d’une pomme : large, un creux en haut, un plus petit en bas."""
    pts = []
    for i in range(n):
        a = math.tau * i / n
        e = math.degrees(math.atan2(math.sin(a - math.pi / 2), math.cos(a - math.pi / 2)))
        b = math.degrees(math.atan2(math.sin(a + math.pi / 2), math.cos(a + math.pi / 2)))
        k = 1.0 + 0.07 * math.sin(a) - 0.24 * math.exp(-(e / 19.0) ** 2) - 0.09 * math.exp(-(b / 17.0) ** 2)
        pts.append((r * 1.06 * k * math.cos(a), r * 0.98 * k * math.sin(a)))
    return pts


def feuille(l, h, n=8):
    return [(l * i / n, -h * math.sin(math.pi * (i / n) ** 0.85)) for i in range(n + 1)] + [(l * i / n, h * math.sin(math.pi * (i / n) ** 0.85)) for i in range(n - 1, 0, -1)]


def construire():
    m = socle("case_cueillette", pomme(1.0), "FF9A3D", "FFD9B0", "B8622A")
    m.plaque([(x, y - 0.14) for x, y in pomme(0.52, 36)], 0.10, "nuit", position=(0, 0, 0.05), biseau=0.02)
    m.plaque([(-0.045, 0.18), (0.045, 0.18), (0.07, 0.50), (-0.03, 0.50)], 0.10, "nuit", position=(0, 0, 0.052), biseau=0.015)
    m.plaque(feuille(0.46, 0.13), 0.12, "feuille_sombre", position=(0.05, 0.34, 0.06), rotation=(0, 0, 24), biseau=0.02)
    m.plaque([(-0.25 + 0.07 * math.cos(math.tau * i / 12), 0.02 + 0.13 * math.sin(math.tau * i / 12)) for i in range(12)], 0.03, "FFD9B0", position=(0, 0, 0.112), biseau=0.0)
    return m
