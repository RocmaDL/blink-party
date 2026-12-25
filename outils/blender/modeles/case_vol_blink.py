"""Case vol de Blink : losange violet, masque de voleur en relief."""
import math

from cases import FINITION, arrondi, socle  # noqa: F401


def construire():
    los = arrondi([(0, -1.18), (1.18, 0), (0, 1.18), (-1.18, 0)], 0.42, 6)
    m = socle("case_vol_blink", los, "violet", "D6C6FF", "5B3BC0")
    demi = [(0, 0.17), (0.16, 0.25), (0.40, 0.30), (0.66, 0.22), (0.70, 0.04), (0.58, -0.18), (0.34, -0.29), (0.13, -0.20), (0, -0.08)]
    m.plaque(demi[::-1][:1] + demi[1:-1][::-1] + demi[:1] + [(-x, y) for x, y in demi[1:-1]], 0.10, "nuit", position=(0, 0, 0.05), biseau=0.02)
    for s in (-1, 1):
        oeil = [(s * 0.34 + 0.17 * math.cos(math.tau * i / 16), 0.02 + 0.105 * math.sin(math.tau * i / 16)) for i in range(16)]
        m.plaque(oeil, 0.04, "lampe", position=(0, 0, 0.11), biseau=0.0)
        m.plaque([(s * 0.34 + 0.055 * math.cos(math.tau * i / 10), 0.02 + 0.055 * math.sin(math.tau * i / 10)) for i in range(10)], 0.03, "nuit", position=(0, 0, 0.14), biseau=0.0)
    return m
