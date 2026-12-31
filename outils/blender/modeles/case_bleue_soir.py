"""Case bleue au Crépuscule : la même, avec ce qu’elle rapporte le soir (réglage de la case × facteur du Crépuscule)."""
from cases import FINITION, disque, reglage, reglage_du_soir, socle, valeur  # noqa: F401


def construire():
    m = socle("case_bleue_soir", disque(1.0), "bleue", "A9D0FF", "2458C4")
    valeur(m, "+", reglage_du_soir("bleue"))
    return m
