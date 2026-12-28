"""Casquette du Capitaine : calotte crème, bandeau et visière bleu nuit, bouton corail. Le bas du bandeau est à l’origine."""
import math

from atelier import Modele
from scene_fondue import SceneFondue

FINITION = {"occlusion": 0.35, "portee": 0.3, "rayons": 24}


def construire():
    m = Modele("casquette", sol=False)
    m.revolution([(0.0, 0.0), (0.33, 0.0), (0.345, 0.02), (0.345, 0.11), (0.33, 0.13), (0, 0.13)], "releve", cotes=22)
    m.revolution([(0.33, 0.12), (0.45, 0.20), (0.46, 0.25), (0.40, 0.31), (0.22, 0.36), (0, 0.37)], "lampe", cotes=22)
    # visière : demi-lune qui dépasse vers la caméra (−Y) et plonge un peu
    n = 14
    dehors = [(0.36 * math.cos(math.pi * i / n), -0.10 - 0.36 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    dedans = [(0.33 * math.cos(math.pi * i / n), -0.29 * math.sin(math.pi * i / n)) for i in range(n, -1, -1)]
    m.plaque(dehors + dedans, 0.055, "nuit", position=(0, 0, 0.035), rotation=(14, 0, 0), biseau=0.015)
    # insigne : une pastille corail cerclée de crème, sur le bandeau
    m.revolution([(0, 0), (0.095, 0), (0.095, 0.03), (0.06, 0.045), (0, 0.045)], "lampe", position=(0, -0.345, 0.12), rotation=(82, 0, 0), cotes=14)
    m.revolution([(0, 0), (0.055, 0), (0.05, 0.03), (0, 0.035)], "store", position=(0, -0.385, 0.125), rotation=(82, 0, 0), cotes=12)
    m.sphere(0.05, "store", position=(0, 0, 0.375), cotes=9, etages=5)
    s = SceneFondue("casquette")
    s.poser(m, bas=0.9)
    return s
