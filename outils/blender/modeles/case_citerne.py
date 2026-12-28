"""Case de la Citerne, au cœur du plateau : une goutte d’eau plus grande que les autres cases (2,4 m), margelle claire, une
pièce d’argent au-dessus des vagues."""
import math

from cases import FINITION, arrondi, disque, socle  # noqa: F401

K = 1.24


def goutte(r=0.95, cy=-0.20, pointe=1.10, n=30):
    d = pointe - cy
    phi = math.acos(r / d)
    debut, fin = math.pi / 2 + phi, math.pi / 2 - phi + math.tau
    arc = [(r * math.cos(debut + (fin - debut) * i / n), cy + r * math.sin(debut + (fin - debut) * i / n)) for i in range(n + 1)]
    bout = arrondi([arc[-1], (0, pointe), arc[0]], 0.34, 6)[7:14]
    return [(x * K, y * K) for x, y in arc + bout]


def vague(y, l, ampl=0.075, n=22):
    return [(-l / 2 + l * i / n, y + ampl * math.sin(math.tau * 2 * i / n), 0.045) for i in range(n + 1)]


def construire():
    contour = goutte()
    m = socle("case_citerne", contour, "3FE6E6", "lampe", "1E8FA8")
    n = len(contour)
    # second liseré, comme un rond dans l’eau
    m.nappe([[(contour[i % n][0] * k, contour[i % n][1] * k - 0.05, 0.004) for k in (0.68, 0.72)] for i in range(n + 1)], 0.018, "A8F7F2")
    for y, l in ((-0.62, 1.10), (-0.88, 0.80)):
        m.tube(vague(y, l), 0.058, "nuit", cotes=6)
    cx, cy = 0.0, 0.02
    m.plaque([(cx + x, cy + y) for x, y in disque(0.47, 28)], 0.16, "nuit", position=(0, 0, 0.07), biseau=0.02)
    m.plaque([(cx + x, cy + y) for x, y in disque(0.39, 28)], 0.06, "argent", position=(0, 0, 0.165), biseau=0.02)
    etoile = [((0.27 if i % 4 == 0 else 0.16 if i % 4 == 2 else 0.075) * math.cos(math.tau * i / 16), (0.27 if i % 4 == 0 else 0.16 if i % 4 == 2 else 0.075) * math.sin(math.tau * i / 16)) for i in range(16)]
    m.plaque([(cx + x, cy + y) for x, y in etoile], 0.05, "nuit", position=(0, 0, 0.205), biseau=0.0)
    return m
