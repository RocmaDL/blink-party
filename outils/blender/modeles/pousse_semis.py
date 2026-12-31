"""Pousse d’un joueur, premier stade : deux cotylédons dodus à sa couleur, presque à plat sur une motte. Largeur 0,85 m, hauteur 0,45 m."""
from atelier import Modele

FINITION = {"bas": 0.80, "occlusion": 0.50, "portee": 0.6}


def construire():
    m = Modele("pousse_semis")
    m.revolution([(0.32, -0.06), (0.25, 0.10), (0, 0.16)], "terre", cotes=11)
    m.tube([(0, 0, 0.10), (0, -0.01, 0.27)], [0.05, 0.06], "feuille_sombre", cotes=6)
    for az, longueur in ((-10, 0.50), (190, 0.46)):
        m.feuille(az, longueur, 0.22, 40, 62, "joueur", base=(0, -0.01, 0.22), epaisseur=0.06, pli=0.16, n=4)
    m.sphere(0.075, "joueur_clair", position=(0, -0.02, 0.32), cotes=7, etages=4)
    return m
