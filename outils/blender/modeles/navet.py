"""Navet géant : bulbe crème à épaules lilas, posé dans sa butte. Hauteur 1,9 m avec les fanes."""
import math

from atelier import Modele


def construire():
    m = Modele("navet")
    m.revolution([(0, 0), (1.0, 0), (0.92, 0.09), (0.68, 0.18), (0.44, 0.20), (0, 0.20)], "braise", cotes=14)
    m.revolution([(0, 0.08), (0.36, 0.08), (0.62, 0.30), (0.74, 0.54), (0.74, 0.66)], "lampe", cotes=18)
    m.revolution([(0.74, 0.65), (0.70, 0.82), (0.54, 0.98), (0.28, 1.06), (0, 1.04)], "lilas", cotes=18)
    for i, (az, lg, mt) in enumerate([(-20, 0.95, 72), (60, 1.0, 62), (130, 0.90, 76), (205, 1.05, 64), (275, 0.9, 70)]):
        m.feuille(az, lg, 0.24, mt, 72, ["feuille_claire", "feuille", "feuille_sombre", "feuille", "feuille_claire"][i],
                  base=(0.07 * math.cos(math.radians(az)), 0.07 * math.sin(math.radians(az)), 1.02), epaisseur=0.06)
    return m
