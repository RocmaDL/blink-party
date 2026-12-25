"""Tout pour ma pomme : un coffre plein à ras bord, le trésor dépasse. Voir `pomme_tas_1`. Le couvercle ferme par-dessus."""
from modeles.pomme_tas_1 import FINITION, tas  # noqa: F401


def construire():
    return tas("pomme_tas_3", [(0.88, 0.44), (0, 0.58)], [
        (-0.56, -0.24, 0.53, 20, -14, "c"), (0.00, -0.31, 0.54, 26, 0, ""), (0.56, -0.24, 0.53, 20, 14, "m"),
        (-0.56, 0.26, 0.58, 18, -14, ""), (0.02, 0.32, 0.62, 22, 0, ""), (0.56, 0.26, 0.58, 18, 14, ""),
        (-0.30, -0.06, 0.69, 26, -12, ""), (0.30, -0.08, 0.69, 28, 12, "c"), (-0.20, 0.26, 0.76, 30, -8, "c"), (0.30, 0.24, 0.75, 26, 10, ""),
        (0.02, 0.02, 0.81, 44, -5, "m")])
