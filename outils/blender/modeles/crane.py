"""Crâne géant de la scène du Chaos, sans sa mâchoire (voir `crane_machoire.py`)."""
from atelier import Modele
from crane import crane_geant

FINITION = {"bas": 0.80, "occlusion": 0.7, "portee": 0.5}


def construire():
    m = Modele("crane", sol=False)
    crane_geant(m)
    return m
