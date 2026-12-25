"""Carotte géante à moitié sortie de terre, dans sa butte. Hauteur 2 m avec les fanes."""
import math

from atelier import Modele


def construire():
    m = Modele("carotte")
    m.revolution([(0, 0), (0.98, 0), (0.90, 0.10), (0.66, 0.21), (0.40, 0.25), (0, 0.25)], "braise", cotes=14)
    # corps à bourrelets
    m.revolution([(0, 0.10), (0.34, 0.10), (0.40, 0.40), (0.38, 0.44), (0.44, 0.52), (0.48, 0.74), (0.46, 0.78), (0.52, 0.86), (0.53, 1.02), (0.46, 1.16), (0.28, 1.22), (0, 1.18)], "store", cotes=16)
    for i, (az, lg, mt) in enumerate([(10, 1.05, 80), (85, 0.95, 70), (155, 1.10, 82), (225, 0.95, 66), (300, 1.0, 74)]):
        m.feuille(az, lg, 0.15, mt, 58, ["feuille", "feuille_claire", "feuille", "feuille_sombre", "feuille_claire"][i],
                  base=(0.08 * math.cos(math.radians(az)), 0.08 * math.sin(math.radians(az)), 1.16), epaisseur=0.06)
    return m
