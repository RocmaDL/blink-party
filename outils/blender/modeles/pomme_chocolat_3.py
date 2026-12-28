"""Tout pour ma pomme : le menton de chocolat d’une troisième rafle, avec sa coulure. Même origine que `pomme_chocolat_1`."""
from atelier import Modele
from modeles.pomme_chocolat_1 import AVANT, CHOCOLAT, FINITION, eclat, trace  # noqa: F401


def construire():
    m = Modele("pomme_chocolat_3", sol=False)
    trace(m, 212, 322, [0.050, 0.088, 0.095, 0.082, 0.050], rx=0.20, rz=0.135)
    m.tube([(0.035, AVANT, -0.52), (0.04, AVANT + 0.01, -0.60), (0.04, AVANT + 0.02, -0.665)], [0.055, 0.040, 0.052], CHOCOLAT, cotes=5)
    eclat(m, 0.30, -0.47, 0.060)
    return m
