"""Petite case : l’aspect d’une case encore fermée. Même disque que la bleue, plus petit et plus clair, « +2 » en relief."""
from cases import FINITION, disque, reglage, socle, valeur  # noqa: F401


def construire():
    m = socle("case_petite", disque(0.86, 24), "8FBEFF", "E4F0FF", "3D74CF")
    valeur(m, "+", reglage("petite", 2), hauteur=0.60)
    return m
