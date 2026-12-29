"""Mâchoire du crâne géant : un modèle à part, parce qu’elle claque."""
from atelier import Modele
from crane import machoire

FINITION = {"bas": 0.80, "occlusion": 0.7, "portee": 0.5}


def construire():
    m = Modele("crane_machoire", sol=False)
    machoire(m)
    return m
