"""Tout pour ma pomme : le petit trésor, quatre grosses pièces au fond du coffre (duos). À poser sur l’ancre « Tas » de `pomme_coffre`.

Un tas n’est fait que de pièces. Dessous, un fond sombre bouche les jours : on ne le remarque pas."""
from atelier import Modele
from modeles.pomme_coffre import carrer
from modeles.pomme_piece import piece

FINITION = {"bas": 0.90, "occlusion": 0.40, "portee": 0.3}
RAYON, EPAIS = 0.30, 0.095


def tas(nom, fond, pieces, cotes=14):
    """`fond` : (proportion, hauteur) du bord au sommet. `pieces` : (x, y, z, bascule vers la caméra, bascule de côté, sorte)."""
    m = Modele(nom)
    m.revolution([(fond[0][0], 0.0), *fond], "4A2A2A", cotes=12, deformer=carrer)
    for i, (x, y, z, rx, ry, sorte) in enumerate(pieces):
        piece(m, RAYON, EPAIS, (x, y, z), (rx, ry, (i * 37) % 50 - 25), mordue=sorte == "m", corail=sorte == "c", cotes=cotes)
    return m


def construire():
    return tas("pomme_tas_1", [(0.84, 0.06), (0, 0.12)], [
        (-0.50, -0.02, 0.19, 20, -12, ""), (0.50, 0.00, 0.19, 22, 12, "c"), (0.00, 0.24, 0.27, 30, 2, ""), (0.02, -0.12, 0.33, 34, -4, "m")], cotes=12)
