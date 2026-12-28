"""Tout pour ma pomme : un beau trésor, au ras du coffre. Voir `pomme_tas_1`."""
from modeles.pomme_tas_1 import FINITION, tas  # noqa: F401


def construire():
    return tas("pomme_tas_2", [(0.86, 0.26), (0, 0.36)], [
        (-0.54, -0.20, 0.36, 18, -10, ""), (0.02, -0.28, 0.36, 22, 2, ""), (0.55, -0.18, 0.36, 18, 12, ""),
        (-0.46, 0.28, 0.42, 26, -8, "c"), (0.46, 0.28, 0.43, 28, 8, ""),
        (-0.24, 0.02, 0.52, 30, -10, ""), (0.30, 0.04, 0.53, 26, 14, "c"), (0.02, 0.10, 0.70, 48, -4, "m")])
