"""Tout pour ma pomme : la moustache de chocolat d’une deuxième rafle. Même origine que `pomme_chocolat_1`."""
from atelier import Modele
from modeles.pomme_chocolat_1 import FINITION, eclat, trace  # noqa: F401


def construire():
    m = Modele("pomme_chocolat_2", sol=False)
    trace(m, 62, 204, [0.045, 0.066, 0.080, 0.090, 0.050])
    eclat(m, -0.29, -0.43, 0.052, 1.2)
    return m
