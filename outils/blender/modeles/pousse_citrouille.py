"""Pousse d’un joueur, dernier stade : une citrouille à sa couleur, posée sur ses feuilles. Diamètre 1,1 m, hauteur 1,1 m."""
import math

from atelier import Modele
from mathutils import Vector

FINITION = {"bas": 0.80, "occlusion": 0.50, "portee": 0.6}
COTES = 8


def creux(x, y):
    """0 au milieu d’une côte, 1 au fond d’un sillon."""
    return (1.0 - abs(math.cos(COTES / 2 * math.atan2(y, x)))) ** 1.4


def cotes(v):
    k = 1.0 - 0.17 * creux(v.x, v.y)
    return Vector((v.x * k, v.y * k, v.z))


def teinte(c, n):
    if creux(c.x, c.y) > 0.45:
        return "joueur_fonce"
    return "joueur_clair" if c.z > 0.66 else "joueur"


def construire():
    m = Modele("pousse_citrouille")
    m.revolution([(0.36, -0.12), (0.51, 0.10), (0.57, 0.34), (0.51, 0.60), (0.31, 0.81), (0, 0.77)], teinte, cotes=32, deformer=cotes)
    m.tube([(0, 0, 0.72), (0.01, 0, 0.92), (0.06, -0.01, 1.03), (0.15, -0.02, 1.08)], [0.12, 0.075, 0.065, 0.08], "feuille_sombre", cotes=6)
    m.feuille(-28, 0.52, 0.17, 30, 74, "feuille", base=(0.03, -0.02, 0.82), epaisseur=0.05, pli=0.25, n=3)
    m.feuille(200, 0.44, 0.15, 30, 74, "feuille_claire", base=(-0.03, 0, 0.82), epaisseur=0.05, pli=0.25, n=3)
    return m
