"""Rocher rond moussu, deux masses. Hauteur 1,2 m."""
from atelier import Modele


def construire():
    m = Modele("rocher")
    m.boule(0.86, "brume", (0, 0, 0.42), 14, bosses=0.20, cotes=10, etages=6, echelle=(1.15, 0.95, 0.80))
    m.boule(0.46, "trait", (0.92, -0.28, 0.18), 5, bosses=0.20, cotes=8, etages=5, echelle=(1.1, 1, 0.8))
    m.boule(0.62, "feuille", (-0.10, 0.06, 0.82), 8, bosses=0.12, cotes=10, etages=6, echelle=(1.15, 1, 0.42))
    return m
