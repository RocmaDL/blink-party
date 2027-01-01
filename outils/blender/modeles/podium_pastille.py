"""La place d’un joueur sur la terrasse du podium : une pastille par rang, du quatrième au dernier. Origine sur la terrasse."""
from atelier import Modele

FINITION = {"bas": 0.84, "occlusion": 0.5, "portee": 1.6}


def construire():
    m = Modele("podium_pastille", sol=False)
    m.revolution([(0, -0.02), (0.82, -0.02), (0.86, 0.03), (0.86, 0.08), (0.80, 0.13), (0, 0.13)], "brume", cotes=24)
    m.ancre("Pion", (0, 0, 0.13))
    return m
