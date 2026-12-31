"""Lanterne de quai : une potence de bois et sa lanterne carrée. 1,5 × 0,7 × 2,8 m. La potence tend la lanterne vers +X.

Petit chapeau et verre aux épaules larges : la caméra regarde d’en haut, et seules les faces tournées vers le ciel prennent la
couleur pleine de la lampe. L’ancre `Lumiere` est au milieu du verre.
"""
import math

from atelier import Modele

FINITION = {"bas": 0.70, "occlusion": 0.45, "portee": 0.35}
X = 0.42                    # aplomb de la lanterne


def poutre(m, a, b, section, couleur, biseau=0.025):
    """Pièce de bois droite de `a` à `b` ; `section` : (épaisseur dans le plan de la pente, largeur)."""
    d = [q - p for p, q in zip(a, b)]
    long = math.dist(a, b)
    m.boite((*section, long), couleur, position=[(p + q) / 2 for p, q in zip(a, b)],
            rotation=(0, math.degrees(math.acos(d[2] / long)), math.degrees(math.atan2(d[1], d[0]))), biseau=biseau)


def construire():
    m = Modele("port_lanterne")
    m.boite((0.46, 0.46, 0.20), "7B4F35", position=(-0.45, 0, 0.10), biseau=0.04)
    poutre(m, (-0.45, 0, 0.1), (-0.45, 0, 2.62), (0.20, 0.20), "bois")
    m.boite((0.28, 0.28, 0.12), "cuivre", position=(-0.45, 0, 0.30), biseau=0.02)
    m.revolution([(0, -0.05), (0.19, -0.05), (0.19, 0.06), (0, 0.20)], "cuivre", position=(-0.45, 0, 2.60), rotation=(0, 0, 45), cotes=4)
    poutre(m, (-0.50, 0, 2.36), (0.66, 0, 2.50), (0.15, 0.15), "9C6A48")
    poutre(m, (-0.42, 0, 1.78), (0.10, 0, 2.40), (0.12, 0.12), "7B4F35")
    # la lanterne : crochet, chapeau, verre à épaules, quatre arêtes de cuivre, fond
    m.tube([(X, 0, 2.46), (X, 0, 2.24)], 0.045, "cuivre", cotes=6)
    m.revolution([(0, 0), (0.25, 0), (0.25, 0.06), (0.08, 0.17), (0, 0.17)], "cuivre", position=(X, 0, 2.12), rotation=(0, 0, 45), cotes=4)
    verre = [(0.30, 1.44), (0.46, 1.84), (0.22, 2.14)]
    m.revolution([(0, verre[0][1]), *verre, (0, verre[-1][1])], "lampe", position=(X, 0, 0), rotation=(0, 0, 45), cotes=4)
    m.aplats.append(m.pieces[-1][2:4])    # verre allumé : ni ombre peinte ni trait
    for i in range(4):
        a = math.radians(45 + 90 * i)
        m.tube([(X + r * math.cos(a), r * math.sin(a), z) for r, z in verre], 0.036, "cuivre", cotes=4)
    m.revolution([(0, 0), (0.22, 0), (0.35, 0.07), (0.35, 0.13), (0, 0.13)], "cuivre", position=(X, 0, 1.34), rotation=(0, 0, 45), cotes=4)
    m.ancre("Lumiere", (X, 0, 1.82))
    return m
