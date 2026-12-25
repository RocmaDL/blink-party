"""Citrouille géante du Potager : dix côtes marquées, pédoncule tordu, une feuille au sol. Diamètre 1,7 m."""
import math

from atelier import Modele
from mathutils import Vector


def cotes(v):
    a = math.atan2(v.y, v.x)
    k = 1.0 - 0.13 * (1.0 - abs(math.cos(5.0 * a))) ** 1.6
    return Vector((v.x * k, v.y * k, v.z * (0.96 + 0.04 * k)))


def construire():
    m = Modele("citrouille")
    m.revolution([(0, 0.02), (0.42, 0.0), (0.72, 0.14), (0.86, 0.42), (0.84, 0.72), (0.66, 0.98), (0.36, 1.08), (0.14, 1.02), (0, 0.98)], "store", cotes=40, deformer=cotes)
    m.tube([(0, 0, 0.96), (0.02, 0, 1.18), (0.10, 0.03, 1.34), (0.24, 0.05, 1.42)], [0.17, 0.10, 0.085, 0.10], "feuille_sombre", cotes=7)
    m.feuille(-50, 0.95, 0.30, 34, 62, "feuille", base=(0.06, -0.05, 1.03))
    m.feuille(150, 0.70, 0.24, 30, 70, "feuille_claire", base=(-0.05, 0.03, 1.03))
    m.tube([(0.1, -0.1, 1.05), (0.42, 0.22, 1.24), (0.66, 0.42, 1.12), (0.80, 0.42, 0.92), (0.95, 0.52, 0.84)], [0.03, 0.028, 0.025, 0.022, 0.02], "feuille_sombre", cotes=5)
    return m
