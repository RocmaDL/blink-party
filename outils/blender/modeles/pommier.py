"""Pommier du Verger d’astéroïdes : tronc penché, couronne ronde, sept pommes. Hauteur 3,6 m."""
import math

from atelier import Modele


def construire():
    m = Modele("pommier")
    m.tube([(0, 0, -0.05), (-0.06, 0, 0.40), (-0.12, 0.03, 1.0), (0.04, 0.02, 1.7)], [0.38, 0.24, 0.20, 0.16], "braise", cotes=9)
    m.tube([(-0.10, 0, 0.95), (-0.52, -0.12, 1.45), (-0.80, -0.14, 1.75)], [0.13, 0.11, 0.08], "braise", cotes=7)
    m.boule(1.20, "feuille", (0.12, 0, 2.38), 21, bosses=0.10, cotes=14, etages=9, echelle=(1.08, 1.0, 0.86))
    m.boule(0.72, "feuille_sombre", (-0.90, -0.12, 1.98), 4, bosses=0.10, cotes=11, etages=7, echelle=(1, 1, 0.86))
    m.boule(0.62, "feuille_claire", (-0.18, -0.20, 3.16), 9, bosses=0.10, cotes=11, etages=7, echelle=(1.1, 1, 0.8))
    for az, el, r in ((-95, 8, 1.24), (-60, 28, 1.22), (-125, 34, 1.20), (-30, -8, 1.28), (20, 14, 1.30), (90, 16, 1.22), (165, 30, 1.16)):
        a, e = math.radians(az), math.radians(el)
        x, y, z = 0.12 + r * 1.04 * math.cos(a) * math.cos(e), r * math.sin(a) * math.cos(e), 2.36 + r * 0.86 * math.sin(e)
        m.sphere(0.20, "store", position=(x, y, z), cotes=8, etages=5, echelle=(1, 1, 0.92))
        m.tube([(x, y, z + 0.14), (x + 0.02, y, z + 0.27)], 0.025, "braise", cotes=5)
    return m
