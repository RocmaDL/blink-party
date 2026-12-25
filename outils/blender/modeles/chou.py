"""Chou géant : trois couronnes de feuilles autour d’un cœur. Remplace les buissons anguleux. Diamètre 2 m, bas (0,9 m)."""
from atelier import Modele, hasard


def construire():
    m = Modele("chou")
    alea = hasard(7)
    m.sphere(0.44, "feuille_claire", position=(0, 0, 0.48), cotes=14, etages=8, echelle=(1, 1, 0.95))
    for couronne, (n, lg, la, mt, rt, teinte) in enumerate([(6, 1.05, 0.44, 30, 52, "feuille_sombre"), (6, 0.88, 0.40, 58, 60, "feuille"), (5, 0.70, 0.34, 82, 70, "feuille_claire")]):
        for i in range(n):
            az = 360.0 * i / n + couronne * 28 + alea.uniform(-7, 7)
            m.feuille(az, lg * alea.uniform(0.92, 1.06), la, mt + alea.uniform(-4, 4), rt, teinte, base=(0, 0, 0.08), epaisseur=0.05, pli=0.45, n=4)
    return m
