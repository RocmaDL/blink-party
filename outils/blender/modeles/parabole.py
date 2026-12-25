"""Parabole de l’Observatoire : coupe lisse inclinée, trois bras, source lumineuse, pied tournant. Hauteur 2,8 m."""
import math

from atelier import Modele

INC = -48


def construire():
    m = Modele("parabole")
    m.revolution([(0, 0), (0.72, 0), (0.70, 0.12), (0.50, 0.22), (0.40, 0.24), (0, 0.24)], "releve", cotes=18)
    m.revolution([(0.34, 0.22), (0.24, 0.40), (0.20, 1.10), (0.28, 1.24), (0, 1.30)], "brume", cotes=14)
    m.boite((0.34, 0.60, 0.44), "store", position=(0, 0.02, 1.32), biseau=0.06)
    pos = (0, -0.16, 1.62)
    coupe = [(0, 0.0), (0.42, 0.05), (0.80, 0.20), (1.10, 0.44), (1.18, 0.47), (1.20, 0.41), (0.88, 0.12), (0.46, -0.06), (0, -0.12)]
    m.revolution(coupe, "lampe", position=pos, rotation=(-INC, 0, 0), cotes=26)
    m.revolution([(0.50, 0.078), (0.52, 0.092), (0.60, 0.122), (0.61, 0.108)], "trait", position=pos, rotation=(-INC, 0, 0), cotes=26)
    a = math.radians(-INC)

    def monde(x, y, z):
        return (pos[0] + x, pos[1] + y * math.cos(a) - z * math.sin(a), pos[2] + y * math.sin(a) + z * math.cos(a))

    for i in range(3):
        t = math.tau * i / 3 + math.pi / 6
        m.tube([monde(0.98 * math.cos(t), 0.98 * math.sin(t), 0.34), monde(0, 0, 1.06)], 0.032, "releve", cotes=6)
    m.sphere(0.15, "store", position=monde(0, 0, 1.06), cotes=12, etages=8)
    return m
