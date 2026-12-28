"""Case bleue : on gagne des pièces. Disque, « +4 » en relief (valeur lue dans les réglages du serveur)."""
from cases import FINITION, disque, reglage, socle, valeur  # noqa: F401


def construire():
    m = socle("case_bleue", disque(1.0), "bleue", "A9D0FF", "2458C4")
    valeur(m, "+", reglage("bleue"))
    return m
