"""Case rouge au Crépuscule : la même, avec ce qu’elle prend le soir (réglage de la case × facteur du Crépuscule)."""
from cases import FINITION, disque, reglage, reglage_du_soir, socle, valeur  # noqa: F401


def construire():
    m = socle("case_rouge_soir", disque(1.0), "store", "FFC0AC", "C2402A")
    valeur(m, "\u2212", reglage_du_soir("rouge"))
    return m
