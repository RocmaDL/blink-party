"""Case Chaos : disque festonné, spirale épaisse en relief."""
import math

from cases import FINITION, socle  # noqa: F401


def construire():
    contour = []
    for i in range(60):
        a = math.tau * i / 60
        r = 0.985 + 0.055 * math.cos(10 * a)
        contour.append((r * math.cos(a), r * math.sin(a)))
    m = socle("case_chaos", contour, "chaos", "FFC7EF", "B83F96")
    n, tours, ligne = 36, 1.7, []
    for i in range(n + 1):
        t = i / n
        a = tours * math.tau * t + 0.6
        r = 0.04 + 0.60 * t
        w = 0.088 * min(1.0, 0.45 + 2.4 * t, 0.25 + 9 * (1 - t))
        ligne.append([((r - w) * math.cos(a), (r - w) * math.sin(a), 0.04), ((r + w) * math.cos(a), (r + w) * math.sin(a), 0.04)])
    m.nappe(ligne, 0.09, "nuit")
    return m
