"""La roulette à tartes : les yeux du canon et ses sourcils, à poser sur l’ancre « Yeux » de `roulette_canon`.

Origine au bas des yeux : les écraser en hauteur (scale.y) les fait cligner derrière leurs bosses de cuivre."""
from atelier import Modele

FINITION = {"bas": 0.94, "occlusion": 0.25, "portee": 0.3}


def construire():
    m = Modele("roulette_yeux", sol=False)
    for s in (-1, 1):
        x = s * 0.27
        m.sphere(0.235, "lampe", position=(x, -0.05, 0.10), cotes=14, etages=8, echelle=(1.0, 0.85, 1.05))
        m.sphere(0.115, "nuit", position=(x - s * 0.045, -0.215, 0.11), cotes=10, etages=6, echelle=(1.0, 0.45, 1.1))
        m.sphere(0.034, "lampe", position=(x - s * 0.045 + 0.040, -0.268, 0.160), cotes=6, etages=4, echelle=(1.0, 0.5, 1.0))
        # sourcils corail, froncés : le canon a déjà choisi quelqu’un
        m.tube([(x + s * 0.23, -0.12, 0.405), (x, -0.20, 0.350), (x - s * 0.19, -0.20, 0.265)], [0.040, 0.062, 0.050], "store", cotes=6)
    return m
