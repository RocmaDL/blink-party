"""La roulette à tartes : la crème d’une première tarte, en bandeau sur le front du pion. Elle n’approche jamais les yeux.

Les trois `roulette_creme_*` se cumulent. Origine : le milieu entre les ancres `OeilG` et `OeilD` du pion."""
import math

from atelier import Modele

FINITION = {"bas": 0.90, "occlusion": 0.30, "portee": 0.3}
RECUL = 0.13    # la crème reste derrière le plan des yeux : elle les encadre sans les couvrir


def arc(m, debut, fin, rx, rz, rayons, avance=0.0):
    """Boudin de crème autour du regard, d’un angle à l’autre (degrés, 90 = au-dessus). `avance` : bombé vers la caméra en son milieu."""
    n = len(rayons) - 1
    angles = [math.radians(debut + (fin - debut) * i / n) for i in range(n + 1)]
    pts = [(rx * math.cos(a), RECUL - avance * math.sin(math.pi * i / n), rz * math.sin(a)) for i, a in enumerate(angles)]
    m.tube(pts, rayons, "lampe", cotes=8)
    for p, r in ((pts[0], rayons[0]), (pts[-1], rayons[-1])):
        m.sphere(r * 0.985, "lampe", position=p, cotes=8, etages=4)


def goutte(m, x, z, long, r, y=RECUL - 0.05):
    m.tube([(x, y, z), (x, y - 0.01, z - long * 0.55), (x, y - 0.01, z - long)], [r * 0.85, r * 0.72, r], "lampe", cotes=7)
    m.sphere(r * 0.985, "lampe", position=(x, y - 0.01, z - long), cotes=7, etages=4)


def construire():
    m = Modele("roulette_creme_1", sol=False)
    arc(m, 188, -6, 0.54, 0.40, [0.09, 0.14, 0.19, 0.17, 0.21, 0.16, 0.17, 0.10])
    # la mèche, qui retombe d’un côté
    m.tube([(-0.05, RECUL + 0.02, 0.46), (-0.02, RECUL, 0.64), (0.07, RECUL, 0.76), (0.18, RECUL - 0.02, 0.78)], [0.17, 0.13, 0.075, 0.02], "lampe", cotes=9)
    goutte(m, 0.535, 0.02, 0.24, 0.075)
    goutte(m, -0.545, -0.02, 0.12, 0.070)
    return m
