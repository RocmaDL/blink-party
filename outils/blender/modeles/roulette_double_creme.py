"""La roulette à tartes, gadget : la double crème, une bombe de chantilly marquée « ×2 », chapeau de crème compris."""
import math

from atelier import Modele
from mathutils import Vector
from objets import FINITION, tourner  # noqa: F401


def tourbillon(v):
    a = math.atan2(v.y, v.x)
    t = min(max((v.z - 0.98) / 0.34, 0.0), 1.0)
    e = 1.0 + 0.14 * (1.0 - 0.5 * t) * math.cos(5.0 * a - 3.6 * t)
    return Vector((v.x * e, v.y * e, v.z))


def construire():
    m = Modele("roulette_double_creme", sol=False)
    m.revolution([(0, 0), (0.27, 0), (0.30, 0.03), (0.30, 0.10)], "releve", cotes=28)
    m.revolution([(0.29, 0.08), (0.285, 0.68), (0.30, 0.70), (0.27, 0.77), (0.16, 0.86), (0, 0.87)], lambda c, n: "lilas" if c.z < 0.69 else "argent", cotes=28)
    # l’étiquette crème et son « ×2 »
    m.plaque([(0.235 * math.cos(math.tau * k / 22), 0.235 * math.sin(math.tau * k / 22)) for k in range(22)], 0.10, "lampe", position=(0, -0.285, 0.40), rotation=(90, 0, 0), biseau=0.02)
    # la police du jeu n’a pas de « × » : deux barres croisées
    for angle in (45, -45):
        m.plaque([(-0.095, -0.026), (0.095, -0.026), (0.095, 0.026), (-0.095, 0.026)], 0.05 if angle > 0 else 0.056, "nuit", position=(-0.105, -0.345, 0.40), rotation=(90, angle, 0), biseau=0.0)
        m.aplats.append(m.pieces[-1][2:4])
    m.texte("2", 0.20, 0.06, "nuit", position=(0.085, -0.345, 0.40))
    # la buse et la crème
    m.revolution([(0.13, 0.84), (0.13, 0.92), (0.09, 0.98), (0, 1.0)], "store", cotes=14)
    m.revolution([(0, 0.95), (0.18, 0.95), (0.235, 1.01), (0.21, 1.10), (0.15, 1.15), (0.145, 1.18), (0.09, 1.27), (0.03, 1.36), (0, 1.38)], "lampe", cotes=20, deformer=tourbillon)
    tourner(m, 0, (0, 0, 0.6), rz=14, ry=8)
    return m
