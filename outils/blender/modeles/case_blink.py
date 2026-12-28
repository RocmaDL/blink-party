"""Case Blink, plus grande : disque jaune à huit rayons, œil ouvert en relief."""
import math

from cases import FINITION, arrondi, disque, socle  # noqa: F401


def construire():
    m = socle("case_blink", disque(1.25, 44), "blink", "lampe", "C99A12")
    for i in range(8):
        a = math.tau * i / 8
        c = arrondi([(1.20, -0.10), (1.58, -0.05), (1.58, 0.05), (1.20, 0.10)], 0.04, 2)
        m.plaque([(x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)) for x, y in c], 0.18, "blink", position=(0, 0, -0.10), biseau=0.03)
    n = 16
    grille = []
    for i in range(n * 2 + 1):
        t = i / (n * 2) * math.tau
        def bord(k):
            x = 0.80 * k * math.cos(t)
            return x, 0.46 * k * math.copysign(abs(math.sin(t)) ** 1.25, math.sin(t)) - 0.08
        grille.append([(*bord(k), 0.045) for k in (0.84, 1.0)])
    m.nappe(grille, 0.09, "nuit")
    m.plaque([(0.27 * math.cos(math.tau * i / 22), 0.27 * math.sin(math.tau * i / 22) - 0.08) for i in range(22)], 0.10, "nuit", position=(0, 0, 0.05), biseau=0.015)
    m.plaque([(0.09 + 0.08 * math.cos(math.tau * i / 12), 0.03 + 0.08 * math.sin(math.tau * i / 12)) for i in range(12)], 0.03, "lampe", position=(0, 0, 0.11), biseau=0.0)
    for x, dx in ((-0.42, -0.13), (0, 0), (0.42, 0.13)):
        y0 = 0.40 if x == 0 else 0.33
        m.tube([(x, y0, 0.05), (x + dx, y0 + 0.26, 0.05)], 0.055, "nuit", cotes=7)
    return m
