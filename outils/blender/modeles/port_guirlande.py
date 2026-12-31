"""Guirlande de cinq lanternes entre deux mâts : le repère du quai des lanternes. 6,5 × 0,7 × 3,4 m.

Une ancre par lanterne, `Lumiere_0` à `Lumiere_4`, au milieu du verre.
"""
import math

from atelier import Modele

FINITION = {"bas": 0.72, "occlusion": 0.40, "portee": 0.35}
E, HAUT, FLECHE = 3.0, 3.0, 0.62
CORDE = "DCC19A"


def corde(t):
    """Point de la corde, t de 0 (mât gauche) à 1 (mât droit)."""
    return (E * (2 * t - 1), 0.0, HAUT - 4 * FLECHE * t * (1 - t))


def construire():
    m = Modele("port_guirlande")
    for s in (-1, 1):
        m.boite((0.52, 0.52, 0.22), "7B4F35", position=(s * E, 0, 0.11), biseau=0.04)
        # les mâts penchent vers l’extérieur, comme tendus par la corde
        m.boite((0.20, 0.20, 3.10), "bois", position=(s * (E + 0.02), 0, 1.65), rotation=(0, s * 1.5, 0), biseau=0.025)
        m.boite((0.29, 0.29, 0.13), "cuivre", position=(s * (E - 0.01), 0, 0.34), biseau=0.02)
        m.revolution([(0, -0.05), (0.20, -0.05), (0.20, 0.07), (0, 0.26)], "cuivre", position=(s * (E + 0.06), 0, 3.16), rotation=(0, 0, 45), cotes=4)
    m.tube([corde(i / 12) for i in range(13)], 0.05, CORDE, cotes=6)
    for i in range(5):
        x, _, z = corde((i + 1) / 6)
        k = 1.0 if i % 2 == 0 else 0.90
        cotes, tour = (4, 45) if i % 2 == 0 else (6, 0)    # carrées et à six pans, une sur deux
        m.revolution([(0, 0.07), (0.06, 0.07), (0.06, -0.08), (0.22 * k, -0.16), (0.22 * k, -0.22), (0, -0.22)], "cuivre", position=(x, 0, z), rotation=(0, 0, tour), cotes=cotes)
        # épaules larges : ce sont elles que la caméra voit, et elles seules prennent la couleur pleine
        m.revolution([(0, 0), (0.20 * k, 0), (0.45 * k, -0.24), (0.45 * k, -0.34), (0.24 * k, -0.60), (0, -0.60)], "lampe", position=(x, 0, z - 0.21), rotation=(0, 0, tour), cotes=cotes)
        m.aplats.append(m.pieces[-1][2:4])
        m.revolution([(0, 0.02), (0.26 * k, 0.02), (0.26 * k, -0.07), (0, -0.14)], "cuivre", position=(x, 0, z - 0.80), rotation=(0, 0, tour), cotes=cotes)
        m.ancre("Lumiere_%d" % i, (x, 0, z - 0.50))
    return m
