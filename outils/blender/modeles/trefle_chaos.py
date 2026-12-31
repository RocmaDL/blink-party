"""Trèfle à quatre feuilles géant de la scène du Chaos : l’autre face du crâne (`crane.py`), même taille et même style. Debout,
face à la caméra (−Y). L’origine est à la hauteur de celle du crâne : la scène les retourne l’un sur l’autre."""
import math

from atelier import Modele
from trefle import CHANCE, feuille

FINITION = {"bas": 0.7, "occlusion": 0.45, "portee": 0.3}
CLAIR = "8CF59A"
TIGE = "1F9E3C"
CENTRE = 0.56    # le milieu des quatre feuilles
LONGUEUR = 0.93


def construire():
    m = Modele("trefle_chaos", sol=False)
    debout = (90, 0, 0)
    m.tube([(0, 0, CENTRE), (0.03, 0.0, 0.0), (0.13, 0.0, -0.45), (0.34, 0.0, -0.74)], [0.11, 0.10, 0.09, 0.075], TIGE, cotes=10)
    for d in (45, 135, 225, 315):
        m.plaque(feuille(LONGUEUR, d, (0.0, 0.0)), 0.30, CHANCE, position=(0, 0, CENTRE), rotation=debout, biseau=0.07)
        c, s = math.cos(math.radians(d)), math.sin(math.radians(d))
        coeur = [(c * 0.22 + x * 0.55, s * 0.22 + y * 0.55) for x, y in feuille(LONGUEUR, d, (0.0, 0.0))]
        m.plaque(coeur, 0.08, CLAIR, position=(0, -0.16, CENTRE), rotation=debout, biseau=0.02)
        nervure = [(0.14, 0.0), (0.40, 0.035), (0.66, 0.0), (0.40, -0.035)]
        m.plaque([(c * u * LONGUEUR - s * v, s * u * LONGUEUR + c * v) for u, v in nervure], 0.04, TIGE, position=(0, -0.205, CENTRE), rotation=debout, biseau=0.0)
    m.sphere(0.15, TIGE, position=(0, -0.08, CENTRE), cotes=12, etages=6, echelle=(1.0, 1.0, 1.0))
    return m
