"""Flèche de choix de route : une grosse flèche bombée, à plat, qui montre l’avant (−Y). 1,5 × 1,7 m, centrée sur l’origine.

Peinte dans Godot à la couleur du joueur qui choisit (`Astres.peindre`).
"""
from atelier import Modele

FINITION = {"bas": 0.80, "occlusion": 0.25}


def contour(k=1.0):
    """Flèche vue de dessus, pointe vers −Y ; `k` la resserre vers son centre."""
    pts = [(0.0, -0.88), (0.76, -0.06), (0.36, -0.06), (0.36, 0.74), (-0.36, 0.74), (-0.36, -0.06), (-0.76, -0.06)]
    if k == 1.0:
        return pts
    return [(0.0, -0.68), (0.47, -0.17), (0.21, -0.17), (0.21, 0.59), (-0.21, 0.59), (-0.21, -0.17), (-0.47, -0.17)]


def construire():
    m = Modele("fleche", sol=False)
    m.plaque(contour(), 0.34, "joueur", biseau=0.075, segments=3)
    m.plaque(contour(0.6), 0.10, "joueur_clair", position=(0, 0, 0.155), biseau=0.03, segments=2)
    return m
