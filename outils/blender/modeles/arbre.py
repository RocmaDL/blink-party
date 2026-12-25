"""Arbre rond du jardin : tronc fourchu et trois masses de feuillage. Hauteur 4 m."""
from atelier import Modele


def construire():
    m = Modele("arbre")
    m.tube([(0, 0, -0.05), (0.02, 0, 0.35), (0.06, 0.02, 1.0), (0.0, 0.0, 1.9)], [0.36, 0.23, 0.19, 0.14], "braise", cotes=9)
    m.tube([(0.05, 0.0, 1.1), (0.48, -0.10, 1.62), (0.78, -0.12, 2.0)], [0.12, 0.10, 0.08], "braise", cotes=7)
    m.boule(1.22, "feuille", (-0.12, 0.05, 2.62), 3, bosses=0.12, cotes=14, etages=9, echelle=(1, 1, 0.90))
    m.boule(0.74, "feuille_claire", (0.92, -0.22, 2.20), 11, bosses=0.12, cotes=12, etages=8, echelle=(1, 1, 0.88))
    m.boule(0.66, "feuille_sombre", (-0.86, 0.30, 1.98), 5, bosses=0.12, cotes=11, etages=7, echelle=(1, 1, 0.88))
    m.boule(0.60, "feuille_claire", (0.18, -0.30, 3.52), 8, bosses=0.10, cotes=11, etages=7, echelle=(1, 1, 0.85))
    return m
