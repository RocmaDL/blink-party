"""Tout pour ma pomme : le ressort de `pomme_main`. Un mètre de long vers l’avant (−Y, donc +Z dans Godot), origine à son pied :
on l’étire par l’échelle sur cet axe seulement."""
import math

from atelier import Modele

FINITION = {"bas": 0.95, "occlusion": 0.20, "portee": 0.2}


def construire():
    m = Modele("pomme_ressort", sol=False)
    tours, pas = 4, 5
    n = tours * pas
    m.tube([(0.135 * math.cos(math.tau * i / pas), -i / n, 0.135 * math.sin(math.tau * i / pas)) for i in range(n + 1)], 0.032, "brume", cotes=3)
    return m
