"""Pousse d’un joueur, deuxième stade : cinq feuilles en rosette et un bouton prêt à s’ouvrir. Largeur 1,1 m, hauteur 0,95 m.
`pousse` reste celle de l’ancien plateau, où elle ne grandit pas."""
from atelier import Modele

FINITION = {"bas": 0.80, "occlusion": 0.50, "portee": 0.6}


def construire():
    m = Modele("pousse_feuillue")
    m.revolution([(0.32, -0.06), (0.25, 0.10), (0, 0.16)], "terre", cotes=11)
    m.tube([(0, 0, 0.10), (0.01, 0, 0.36), (0, -0.02, 0.64)], [0.065, 0.055, 0.06], "feuille_sombre", cotes=6)
    for az, z, longueur, largeur, montee, teinte in ((-14, 0.20, 0.66, 0.22, 48, "joueur"), (194, 0.20, 0.66, 0.22, 48, "joueur"), (268, 0.24, 0.52, 0.20, 40, "joueur"), (62, 0.34, 0.54, 0.19, 56, "joueur_fonce"), (118, 0.34, 0.54, 0.19, 56, "joueur_fonce")):
        m.feuille(az, longueur, largeur, montee, 76, teinte, base=(0, -0.01, z), epaisseur=0.055, pli=0.20, n=3)
    m.revolution([(0, 0.57), (0.17, 0.68), (0.16, 0.83), (0, 0.97)], "joueur_clair", cotes=9)
    return m
