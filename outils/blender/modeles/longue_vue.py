"""Navette de l’Observatoire : une longue-vue de laiton sur trépied, avec une nacelle pour le pion.

La lentille pointe vers +X (sens du vol). Mêmes ancres et même hauteur de plancher que l’arrosoir.
"""
import math

from atelier import Modele


def construire():
    m = Modele("longue_vue", sol=False)
    axe = {"position": (0, 0, 0.86), "rotation": (0, 90, 0), "cotes": 22}
    # trois tubes emboîtés, du plus fin (œilleton) au plus large (lentille)
    m.revolution([(0, -1.86), (0.24, -1.86), (0.34, -1.80), (0.34, -1.66), (0.26, -1.60), (0.26, -1.50)], "releve", **axe)
    m.revolution([(0.26, -1.52), (0.38, -1.48), (0.38, -0.86)], "lampe", **axe)
    m.revolution([(0.38, -0.88), (0.47, -0.86), (0.47, -0.70), (0.44, -0.68)], "store", **axe)
    m.revolution([(0.44, -0.70), (0.50, -0.66), (0.50, 0.40)], "ambre", **axe)
    m.revolution([(0.50, 0.38), (0.60, 0.40), (0.60, 0.58), (0.56, 0.60)], "store", **axe)
    m.revolution([(0.56, 0.58), (0.63, 0.62), (0.66, 1.42)], "lampe", **axe)
    m.revolution([(0.66, 1.40), (0.78, 1.44), (0.80, 1.52), (0.80, 1.70), (0.74, 1.76), (0.62, 1.76), (0.60, 1.58)], "releve", **axe)
    # lentille bombée et reflet
    m.revolution([(0.62, 1.58), (0.48, 1.65), (0.26, 1.70), (0, 1.72)], "ciel", **axe)
    m.sphere(0.13, "lampe", position=(1.66, -0.22, 1.14), cotes=10, etages=6, echelle=(0.35, 1.0, 1.0))
    # nacelle : le pion s’y tient, tête dehors
    m.revolution([(0, 0.98), (0.66, 0.98), (0.84, 1.10), (0.90, 1.30), (0.88, 1.48)], "lilas", cotes=22)
    m.revolution([(0.80, 1.44), (0.92, 1.44), (0.98, 1.50), (0.98, 1.58), (0.92, 1.64), (0.82, 1.64), (0.77, 1.58), (0.77, 1.44)], "releve", cotes=22)
    m.revolution([(0.79, 1.54), (0.76, 1.18), (0, 1.18)], "trait", cotes=22)
    # trois ailerons d’étoile à l’arrière
    aileron = [(-0.10, 0.30), (-0.62, 0.92), (-0.98, 0.98), (-0.84, 0.62), (-0.72, 0.30)]
    for angle in (0, 120, -120):
        a = math.radians(angle)
        m.plaque([(x, y) for x, y in aileron], 0.09, "store", position=(-0.86, 0, 0.86),
                 rotation=(90 + angle, 0, 0), biseau=0.03)
    # trépied de bois : la silhouette d’une vraie lunette d’observatoire
    for i in range(3):
        a = math.tau * i / 3 + math.pi / 3
        x, y = math.cos(a), math.sin(a)
        m.tube([(0.30 * x, 0.30 * y, 0.62), (1.04 * x, 1.04 * y, 0.07)], [0.11, 0.08], "terre", cotes=8)
        m.revolution([(0, 0), (0.15, 0), (0.17, 0.03), (0.13, 0.10), (0, 0.11)], "releve", position=(1.06 * x, 1.06 * y, 0), cotes=10)
    m.ancre("Pion", (0, 0, 1.18))
    m.ancre("Tuyere", (0, 0, 0.30))
    m.ancre("Pomme", (-1.9, 0, 0.86))
    return m
