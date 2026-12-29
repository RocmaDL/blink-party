"""Case Chaos : disque noir à dents de scie, bord rouge sang, tête de mort en relief qui regarde la télé."""
import math

from cases import FINITION, arrondi, socle  # noqa: F401
from crane import crane_plat

DENTS = 11


def construire():
    contour = []
    for i in range(DENTS):
        for part, r in ((0.0, 1.10), (0.22, 0.93), (0.62, 0.93)):    # une dent couchée, puis le creux
            a = math.tau * (i + part) / DENTS
            contour.append((r * math.sin(a), r * math.cos(a)))
    m = socle("case_chaos", contour[::-1], "3A0A14", "FF2E3E", "1A0509")
    crane_plat(m)
    return m
