"""La roulette à tartes : le pion ficelé, trois tours de ficelle de pâtissier et un nœud devant. Origine au pied du pion."""
import math

from atelier import Modele

FINITION = {"bas": 0.92, "occlusion": 0.30, "portee": 0.3}


def rayee(c, n):
    return "store" if int((math.degrees(math.atan2(c.y, c.x)) + 360 + c.z * 90) // 15) % 3 == 0 else "lampe"


def construire():
    m = Modele("roulette_liens", sol=False)
    tours = 3
    n = 18 * tours
    pts = []
    for i in range(n + 1):
        a = math.tau * tours * i / n - math.pi / 2
        pts.append((0.68 * math.cos(a), 0.04 + 0.56 * math.sin(a), 0.32 + 0.30 * i / n + 0.035 * math.sin(2.0 * a)))
    m.tube(pts, 0.050, rayee, cotes=5)
    x, y, z = 0.0, -0.55, 0.46
    m.sphere(0.095, "store", position=(x, y, z), cotes=10, etages=6)
    for s in (-1, 1):
        boucle = [(s * (0.03 + 0.13 * (1 - math.cos(a))), y - 0.02, z + 0.02 + 0.115 * math.sin(a) + 0.05 * (1 - math.cos(a))) for a in [math.tau * k / 8 for k in range(9)]]
        m.tube(boucle, 0.036, "lampe", cotes=5)
        m.tube([(s * 0.03, y - 0.02, z), (s * 0.13, y - 0.05, z - 0.14), (s * 0.17, y - 0.05, z - 0.28)], [0.036, 0.034, 0.040], "lampe", cotes=5)
    return m
