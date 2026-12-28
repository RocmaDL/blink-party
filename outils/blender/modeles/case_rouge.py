"""Case rouge : on perd des pièces. Disque, « −2 » en relief (valeur lue dans les réglages du serveur)."""
from cases import FINITION, disque, reglage, socle, valeur  # noqa: F401


def construire():
    m = socle("case_rouge", disque(1.0), "store", "FFC0AC", "C2402A")
    valeur(m, "\u2212", reglage("rouge"))
    return m
