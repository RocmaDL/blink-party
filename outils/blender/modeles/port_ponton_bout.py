"""Bout de ponton : une pointe à pans coupés qui ferme un quai, deux bittes de cuivre et un cordage en travers.

Le joint est à l’origine, le dessus à la hauteur 0 : la pointe part vers l’avant (−Y ici, +Z dans Godot) sur 2,5 m.
"""
import math

from atelier import Modele

FINITION = {"bas": 0.80, "occlusion": 0.45, "portee": 0.35}
LARGE, PAS, EPAULE, POINTE = 1.6, 0.5, 1.25, 0.80
CORDE = "DCC19A"


def demi(y):
    """Demi-largeur du pont à la distance `y` du joint."""
    return LARGE if y < EPAULE else LARGE + (POINTE - LARGE) * (y - EPAULE) / (2.5 - EPAULE)


def construire():
    m = Modele("port_ponton_bout", sol=False)
    m.pose = True
    teintes = ("9C6A48", "bois", "7B4F35", "bois", "9C6A48")
    for i in range(5):
        a, b = PAS * i + 0.035, PAS * (i + 1) - 0.035
        r = (0.05, 0.0, 0.0, 0.0, 0.0)[i]
        m.plaque([(-demi(b) + r, -b), (demi(b), -b), (demi(a), -a), (-demi(a) + r, -a)], 0.14, teintes[i], position=(0, 0, -0.07), biseau=0.025)
    # poutres : le long des bords, puis sur les pans coupés et la pointe, aussi profondes que celles du ponton
    for z, h, r, teinte in ((-0.29, 0.32, 0.0, "6A4630"), (-0.565, 0.27, 0.04, "7B4F35")):
        for s in (-1, 1):
            (xa, ya), (xb, yb) = (1.31 - r, -1.30), (0.60 - r, -2.32)
            m.boite((0.18, 1.36, h), teinte, position=(s * xa, -0.68, z), biseau=0.0)
            m.boite((0.18, math.dist((xa, ya), (xb, yb)) + 0.10, h - 0.01), teinte, position=(s * (xa + xb) / 2, (ya + yb) / 2, z), rotation=(0, 0, s * -math.degrees(math.atan2(xa - xb, ya - yb))), biseau=0.0)
        m.boite((1.24 - 2 * r, 0.18, h - 0.02), teinte, position=(0, -2.33 + r, z), biseau=0.0)
    for s in (-1, 1):
        m.boite((0.24, 0.50, 0.05), "cuivre", position=(s * 1.30, -0.25, -0.005), biseau=0.0)
        m.revolution([(0.20, -0.02), (0.20, 0.06), (0.13, 0.12), (0.12, 0.40), (0.23, 0.46), (0.23, 0.56), (0.13, 0.64), (0, 0.64)], "cuivre", position=(s * 0.66, -2.16, 0), rotation=(0, 0, 22.5), cotes=8)
    corde = [(0.66 * (2 * i / 8 - 1), -2.16 - 0.05 * math.sin(math.pi * i / 8), 0.33 - 0.17 * math.sin(math.pi * i / 8)) for i in range(9)]
    m.tube(corde, 0.065, CORDE, cotes=6)
    for s in (-1, 1):
        m.revolution([(0.12, 0.24), (0.20, 0.26), (0.20, 0.38), (0.12, 0.40)], CORDE, position=(s * 0.66, -2.16, 0), cotes=8)
    return m
